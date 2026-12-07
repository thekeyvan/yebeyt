import { createHash } from "node:crypto";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { newCode } from "./codes.js";
import type { Db } from "./db/index.js";
import { isUniqueViolation } from "./db/index.js";
import {
  blocks,
  conversationReads,
  dailyResults,
  divanItems,
  friendRequests,
  friendships,
  gamePlayers,
  games,
  identities,
  messages,
  moshMoves,
  reactions,
  sharedDivanItems,
  sharedDivanLikes,
  sharedDivans,
  users,
} from "./db/schema.js";
import type { Avatar } from "./db/schema.js";
import type { Deps } from "./deps.js";
import { HOUSE_COUPLETS } from "./house.js";
import { getOrCreateConversation } from "./messaging.js";
import { orderedPair } from "./social.js";
import { tehranDate } from "./week.js";
import { upsertUser } from "./users.js";

/**
 * The two testers of App Review and Apple's TestFlight-style checks: `demo.apple` and `demo.google`, who sign in with `REVIEW_PASSWORD` through
 * `POST /v1/auth/review` (the login is the fixed name `demo.apple` or `demo.google`, matched to the identity, not to what the account is called later). Each is a user with
 * a Google identity (real Google subjects are numbers, so none collides) whose subject is `review:apple` or `review:google`, with no email. They are friends,
 * with a chat, a shared divan and a مشاعره between them where it is demo.apple's turn, and so they can play every game against each other; each also
 * has friends with «یه بیت» and two companions, chats with some unread messages, a waiting request, kept couplets, likes and a streak.
 * Everything is made straight in the database: no push, no live event. The companions have no identity, so nobody can sign in as them. All five
 * usernames start with `demo.`, which no real person may take (`usernameProblem`) and which search and suggestions leave out.
 */
export const TESTERS = { "demo.apple": "apple", "demo.google": "google" } as const;
export type Tester = (typeof TESTERS)[keyof typeof TESTERS];
const OTHER: Record<Tester, Tester> = { apple: "google", google: "apple" };
const subjectOf = (who: Tester) => `review:${who}`;
type Spec = { username: string; displayName: string; avatar: Avatar };
const TESTER_SPECS: Record<Tester, Spec> = {
  apple: { username: "demo.apple", displayName: "آزمایشی اپل", avatar: { face: "sand", eyes: "happy", hair: "black", mouth: "smile", accessory: "rose", background: "mint" } },
  google: { username: "demo.google", displayName: "آزمایشی گوگل", avatar: { face: "ivory", eyes: "wink", hair: "lapis", mouth: "grin", accessory: "candle", background: "sky" } },
};
const COMPANIONS = {
  sara: { username: "demo.sara", displayName: "سارا (نمونه)", avatar: { face: "peach", eyes: "wink", hair: "fire", mouth: "grin", accessory: "none", background: "rose" } },
  kian: { username: "demo.kian", displayName: "کیان (نمونه)", avatar: { face: "tan", eyes: "round", hair: "dark", mouth: "calm", accessory: "ney", background: "sky" } },
  omid: { username: "demo.omid", displayName: "امید (نمونه)", avatar: { face: "ivory", eyes: "happy", hair: "amber", mouth: "smile", accessory: "candle", background: "sun" } },
} satisfies Record<string, Spec>;

type Seed = { from: string; kind: "text" | "couplet" | "game"; text?: string; key?: string; agoMin: number };
const text = (from: string, agoMin: number, body: string): Seed => ({ from, kind: "text", text: body, agoMin });
const couplet = (from: string, agoMin: number, key: string): Seed => ({ from, kind: "couplet", key, agoMin });

const key = (i: number): string => HOUSE_COUPLETS[i]!;

/** The chat with each companion, oldest first (`me` is the tester, `peer` the companion); `unread` is how many of the last messages the tester has not read. */
const SARA_CHAT: Seed[] = [
  text("peer", 300, "سلام! خوش اومدی به یه بیت"),
  text("me", 295, "سلام سارا، مرسی! دیشب کلی بیت خوندم"),
  text("peer", 290, "کدوم شاعر؟ من که هنوز عاشق حافظم"),
  couplet("peer", 285, key(2)),
  text("me", 280, "چه قشنگ! این یکی هم مال تو"),
  couplet("me", 279, key(17)),
  text("peer", 60, "این بیت رو دیدی؟"),
  couplet("peer", 59, key(23)),
];
const KIAN_CHAT: Seed[] = [
  text("peer", 200, "سلام، معمای امروز رو حل کردی؟"),
  text("me", 190, "آره، با دومین تلاش درست شد"),
  text("peer", 180, "آفرین! من سه بار طول کشید"),
  text("peer", 30, "این بیت رو برای تو گذاشتم"),
  couplet("peer", 29, key(24)),
];
const HOUSE_CHAT: Seed[] = [couplet("peer", 500, key(0)), text("me", 495, "سلام یه بیت"), couplet("peer", 490, key(5))];
/** The chat of the two testers, by who wrote (`apple`, `google`); the game card of their مشاعره is the `game` line. */
const TESTER_CHAT: Seed[] = [
  text("google", 400, "سلام! من تستر گوگلم"),
  text("apple", 395, "سلام، منم تستر اپل. مشاعره بازی کنیم؟"),
  couplet("apple", 390, key(1)),
  couplet("google", 385, key(6)),
  text("google", 380, "خیلی خوب! بزن بریم"),
  { from: "google", kind: "game", agoMin: 120 },
];
const UNREAD = { sara: 2, kian: 2, house: 0 } as const;

const DIVAN = [0, 1, 3, 6, 8, 17, 19, 21].map(key);
const LIKES = [2, 5, 11, 22, 26].map(key);
/** The shared divan of the two testers: who added it, a note, and who liked it. */
const SHARED = [
  { key: key(0), by: "apple", note: "برای روزای بارونی", likedBy: "google" },
  { key: key(6), by: "google", note: null, likedBy: "apple" },
  { key: key(18), by: "apple", note: null, likedBy: null },
  { key: key(26), by: "google", note: "این یکی رو خیلی دوست دارم", likedBy: "apple" },
] as const;

/** An id that is the same every time for one text, in the shape of a uuid (messages keep one per sender and client id). */
function fixedId(label: string): string {
  const h = createHash("sha256").update(label).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

type People = { me: string; who: Tester; partner: string; sara: string; kian: string; omid: string; house: string | null };
type Tx = Db;

/** Makes the user for a name when there is none (never touching one a real account holds), and fills the name and the face if they are missing. */
async function companion(tx: Tx, spec: Spec): Promise<string> {
  await tx.insert(users).values({ ...spec, visibility: "private" }).onConflictDoNothing({ target: users.username });
  const [row] = await tx.select({ id: users.id }).from(users).where(eq(users.username, spec.username));
  const [identity] = await tx.select({ id: identities.id }).from(identities).where(eq(identities.userId, row!.id)).limit(1);
  if (identity) throw new Error("not a companion"); // a real account holds the name: never touch it
  await tx.update(users).set({ displayName: spec.displayName, avatar: spec.avatar }).where(eq(users.id, row!.id));
  return row!.id;
}

/** A tester gets what it lacks: the username and a public page (only while it has no username, so a later choice stays), the name and the face. */
async function fillTester(tx: Tx, id: string, spec: Spec) {
  const [user] = await tx.select().from(users).where(eq(users.id, id));
  const patch: Partial<typeof users.$inferInsert> = {};
  if (!user!.username) Object.assign(patch, { username: spec.username, visibility: "public" });
  if (!user!.displayName) patch.displayName = spec.displayName;
  if (!user!.avatar) patch.avatar = spec.avatar;
  if (Object.keys(patch).length > 0) await tx.update(users).set(patch).where(eq(users.id, id));
}

async function people(tx: Tx, me: string, partner: string, who: Tester): Promise<People> {
  await fillTester(tx, me, TESTER_SPECS[who]);
  await fillTester(tx, partner, TESTER_SPECS[OTHER[who]]);
  const [house] = await tx.select({ id: users.id }).from(users).where(eq(users.isHouse, true));
  return { me, who, partner, sara: await companion(tx, COMPANIONS.sara), kian: await companion(tx, COMPANIONS.kian), omid: await companion(tx, COMPANIONS.omid), house: house?.id ?? null };
}

/** Lifts the tester's blocks, restores the friendships and leaves Omid's request waiting (an accepted one goes back to a request). */
async function relations(tx: Tx, now: Date, p: People) {
  const peers = [p.partner, p.sara, p.kian, p.omid, ...(p.house ? [p.house] : [])];
  await tx.delete(blocks).where(or(and(eq(blocks.blockerId, p.me), inArray(blocks.blockedId, peers)), and(eq(blocks.blockedId, p.me), inArray(blocks.blockerId, peers))));
  const friends = [p.partner, p.sara, p.kian, ...(p.house ? [p.house] : [])];
  await tx.insert(friendships).values(friends.map((id) => ({ ...orderedPair(p.me, id), createdAt: now }))).onConflictDoNothing();
  await tx.delete(friendRequests).where(or(and(eq(friendRequests.fromId, p.me), inArray(friendRequests.toId, friends)), and(eq(friendRequests.toId, p.me), inArray(friendRequests.fromId, friends))));
  const pair = orderedPair(p.me, p.omid);
  await tx.delete(friendships).where(and(eq(friendships.userLow, pair.userLow), eq(friendships.userHigh, pair.userHigh)));
  await tx.delete(friendRequests).where(or(and(eq(friendRequests.fromId, p.me), eq(friendRequests.toId, p.omid)), and(eq(friendRequests.fromId, p.omid), eq(friendRequests.toId, p.me))));
  await tx.insert(friendRequests).values({ fromId: p.omid, toId: p.me, createdAt: new Date(now.getTime() - 3_600_000) });
}

/**
 * The مشاعره between the two testers, with Google's opening couplet played so it is Apple's turn (the turn is the count of couplets played, odd: seat 1).
 * A game of the two that is waiting, or active and not out of time, is never touched: they may be playing it. Only when there is none is one made.
 */
async function game(tx: Tx, deps: Deps, now: Date, p: People): Promise<{ id: string; code: string }> {
  const [apple, google] = p.who === "apple" ? [p.me, p.partner] : [p.partner, p.me];
  const mine = await tx
    .select({ game: games })
    .from(games)
    .innerJoin(gamePlayers, eq(gamePlayers.gameId, games.id))
    .where(and(eq(games.kind, "mosh"), inArray(games.status, ["waiting", "active"]), eq(gamePlayers.userId, apple)));
  for (const { game: g } of mine) {
    const others = await tx.select({ userId: gamePlayers.userId }).from(gamePlayers).where(eq(gamePlayers.gameId, g.id));
    if (!others.some((o) => o.userId === google)) continue;
    const overdue = g.status === "active" && g.turnStartedAt !== null && g.turnStartedAt.getTime() + g.turnSeconds * 1000 < now.getTime();
    if (!overdue) return { id: g.id, code: g.code };
  }
  const opening = deps.data.byKey.get(key(0));
  if (!opening) throw new Error("couplet not in the deck");
  for (let attempt = 0; ; attempt++) {
    try {
      const [row] = await tx.insert(games).values({ kind: "mosh", turnSeconds: 86_400, status: "active", code: newCode(), createdBy: google, createdAt: now, startedAt: now, turnStartedAt: now }).returning();
      await tx.insert(gamePlayers).values([
        { gameId: row!.id, userId: google, seat: 0, score: 1, joinedAt: now },
        { gameId: row!.id, userId: apple, seat: 1, score: 0, joinedAt: now },
      ]);
      await tx.insert(moshMoves).values({ gameId: row!.id, n: 1, userId: google, key: opening.key, m1: opening.m1, m2: opening.m2, createdAt: now });
      return { id: row!.id, code: row!.code };
    } catch (e) {
      if (!isUniqueViolation(e) || attempt >= 9) throw e; // another open game has that code: try another
    }
  }
}

/**
 * Puts a chat's seeded messages back (a deleted one is restored). `sides` says who `from` names. With `readBy`, what that person has read is set so the last
 * `unread` messages are unread; without it nobody's read mark moves (the testers' own chat may be in use).
 */
async function chat(tx: Tx, now: Date, label: string, sides: Record<string, string>, seeds: Seed[], opts: { readBy?: string; unread?: number; onlyFirst?: boolean; gameCard?: { id: string; code: string } } = {}) {
  const [a, b] = Object.values(sides) as [string, string];
  const conversationId = await getOrCreateConversation(tx, a, b);
  const ids: string[] = [];
  for (const [i, seed] of seeds.entries()) {
    if (seed.kind === "game" && !opts.gameCard) continue;
    const card = seed.kind === "game" ? opts.gameCard : undefined;
    const content = {
      conversationId,
      senderId: sides[seed.from]!,
      kind: seed.kind,
      text: seed.kind === "text" ? seed.text! : null,
      coupletKey: seed.kind === "couplet" ? seed.key! : null,
      payload: card ? { event: "game_invite", gameId: card.id, kind: "mosh", code: card.code } : null,
      deletedAt: null,
    };
    const [row] = await tx
      .insert(messages)
      .values({ ...content, clientId: fixedId(`review-seed:${label}:${i}:${card?.id ?? ""}`), createdAt: new Date(now.getTime() - seed.agoMin * 60_000) })
      .onConflictDoUpdate({ target: [messages.senderId, messages.clientId], set: content })
      .returning({ id: messages.id });
    ids.push(row!.id);
  }
  if (!opts.readBy) return;
  const readUpTo = ids[ids.length - 1 - (opts.unread ?? 0)];
  const read = tx.insert(conversationReads).values({ conversationId, userId: opts.readBy, lastReadMessageId: readUpTo!, lastReadAt: now });
  if (!readUpTo) await tx.delete(conversationReads).where(and(eq(conversationReads.conversationId, conversationId), eq(conversationReads.userId, opts.readBy)));
  else if (opts.onlyFirst) await read.onConflictDoNothing();
  else await read.onConflictDoUpdate({ target: [conversationReads.conversationId, conversationReads.userId], set: { lastReadMessageId: readUpTo, lastReadAt: now } });
}

async function chats(tx: Tx, now: Date, p: People, gameCard: { id: string; code: string } | undefined) {
  const own = (label: string, peer: string, seeds: Seed[], unread: number) => chat(tx, now, `${label}:${p.who}`, { me: p.me, peer }, seeds, { readBy: p.me, unread });
  await own("sara", p.sara, SARA_CHAT, UNREAD.sara);
  await own("kian", p.kian, KIAN_CHAT, UNREAD.kian);
  if (p.house) await own("house", p.house, HOUSE_CHAT, UNREAD.house);
  await chat(tx, now, "testers", { apple: p.who === "apple" ? p.me : p.partner, google: p.who === "google" ? p.me : p.partner }, TESTER_CHAT, { readBy: p.me, unread: 0, onlyFirst: true, gameCard });
}

/** The tester's kept couplets, some likes and a streak of 3 solved puzzle days before today (today's can carry it on), and the shared divan of the two testers. No points, so no leaderboard has them. */
async function content(tx: Tx, now: Date, p: People) {
  const day = 86_400_000;
  await tx
    .insert(divanItems)
    .values(DIVAN.map((k, i) => ({ userId: p.me, key: k, keptAt: new Date(now.getTime() - (i + 1) * day), removedAt: null })))
    .onConflictDoUpdate({ target: [divanItems.userId, divanItems.key], set: { removedAt: null, keptAt: sql`excluded.kept_at` } });
  await tx
    .insert(reactions)
    .values(LIKES.map((k, i) => ({ userId: p.me, key: k, kind: "like" as const, createdAt: new Date(now.getTime() - (i + 1) * 3_600_000) })))
    .onConflictDoNothing();
  const today = tehranDate(now);
  const days = [1, 2, 3].map((n) => tehranDate(new Date(now.getTime() - n * day)));
  await tx.insert(dailyResults).values(days.filter((d) => d < today).map((date, i) => ({ userId: p.me, date, solved: true, tries: i + 1, createdAt: now }))).onConflictDoNothing();

  const ids = { apple: p.who === "apple" ? p.me : p.partner, google: p.who === "google" ? p.me : p.partner };
  const pair = orderedPair(p.me, p.partner);
  await tx.insert(sharedDivans).values(pair).onConflictDoNothing();
  const [divan] = await tx.select({ id: sharedDivans.id }).from(sharedDivans).where(and(eq(sharedDivans.userLow, pair.userLow), eq(sharedDivans.userHigh, pair.userHigh)));
  for (const [i, item] of SHARED.entries()) {
    await tx
      .insert(sharedDivanItems)
      .values({ divanId: divan!.id, key: item.key, addedBy: ids[item.by], note: item.note, createdAt: new Date(now.getTime() - (i + 1) * 7_200_000) })
      .onConflictDoNothing();
    const [row] = await tx.select({ id: sharedDivanItems.id }).from(sharedDivanItems).where(and(eq(sharedDivanItems.divanId, divan!.id), eq(sharedDivanItems.key, item.key)));
    if (item.likedBy) await tx.insert(sharedDivanLikes).values({ itemId: row!.id, userId: ids[item.likedBy] }).onConflictDoNothing();
  }
}

/**
 * Signs a tester in: finds or makes its user (and the other tester's, so they can meet), then makes the account complete: what is missing is put back and
 * nothing is made twice, so it runs at every sign-in, also at the same time (each part is one transaction under one lock). A part that fails is skipped and
 * one generic line is logged; the sign-in goes on. Returns the tester's user id.
 */
export async function ensureTester(deps: Deps, who: Tester): Promise<string> {
  const { db } = deps;
  const me = await upsertUser(db, "google", subjectOf(who), null);
  const partner = await upsertUser(db, "google", subjectOf(OTHER[who]), null);
  const now = deps.now();
  let failed = false;
  const step = async <T>(run: (tx: Tx) => Promise<T>): Promise<T | undefined> => {
    try {
      return await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(5, hashtext('review-account'))`);
        return run(tx);
      });
    } catch {
      failed = true;
      return undefined;
    }
  };
  const found = await step((tx) => people(tx, me, partner, who));
  if (found) {
    await step((tx) => relations(tx, now, found));
    const played = await step((tx) => game(tx, deps, now, found));
    await step((tx) => chats(tx, now, found, played));
    await step((tx) => content(tx, now, found));
  }
  if (failed) deps.log("review account seeding failed");
  return me;
}
