import { normalizeUsername } from "../account/usernameRules";
import { TehranDay } from "../games/tehranDay";

// What the debug server answers for friends, friend requests, blocking, reports, the leaderboard and the feed (Debug/FriendsBackend.swift of the phone): friends
// sara, kian and mahsa and the demo friend «یه بیت»; two requests waiting for the account (آرین, بردیا), one it sent (پریا), and رها with nothing yet. The requests
// and friendships move as on the server, for each debug account on its own. Public pages: نگار (`negar`, a stranger with a streak badge), آرمان (`arman`) and رها;
// a private page: پدرام (`pedram`, a stranger: no follow, 403 on his activity). Follows move too, and the suggestions are نگار, رها and آرمان.

type Friendship = "none" | "requested" | "incoming" | "friends";
type Person = { username: string; displayName: string; avatar: Record<string, string> | null; canPlay?: false; private?: true; badges?: string[] };

const face = (skin: string, hair: string, background: string) => ({ face: skin, eyes: "round", hair, mouth: "smile", accessory: "none", background });

const people: readonly Person[] = [
  { username: "sara.ghazal", displayName: "سارا", avatar: face("peach", "dark", "rose") },
  { username: "kian_k", displayName: "کیان", avatar: face("sand", "fire", "sun") },
  { username: "mahsa.m", displayName: "مهسا", avatar: face("tan", "black", "lapis") },
  { username: "aryan", displayName: "آرین", avatar: face("sand", "black", "mint") },
  { username: "bardia", displayName: "بردیا", avatar: face("peach", "amber", "sun") },
  { username: "paria", displayName: "پریا", avatar: face("tan", "dark", "mint") },
  { username: "raha", displayName: "رها", avatar: face("ivory", "lapis", "sky") },
  /** The demo friend: found and listed like anyone, but it cannot play, and a request to it is accepted at once. */
  { username: "yebeyt", displayName: "یه بیت", avatar: null, canPlay: false },
  { username: "negar", displayName: "نگار", avatar: face("peach", "lapis", "rose"), badges: ["streak7"] },
  { username: "pedram", displayName: "پدرام", avatar: null, private: true },
  { username: "arman", displayName: "آرمان", avatar: face("tan", "amber", "mint") },
];

const person = (username: string): Person | undefined => people.find((one) => one.username === username);

/** Who the account is a friend of, who asked it and whom it asked, in the order the server lists them (the requests newest first), and whom it blocked. */
export class World {
  friends = new Set(["yebeyt", "sara.ghazal", "kian_k", "mahsa.m"]);
  received = ["aryan", "bardia"];
  sent = ["paria"];
  blocked = new Set<string>();
  /** Whom the account follows (a friend counts as followed without being here). */
  following = new Set<string>();

  state(username: string): Friendship {
    return this.friends.has(username) ? "friends" : this.received.includes(username) ? "incoming" : this.sent.includes(username) ? "requested" : "none";
  }

  /** Sends a request; one they sent is accepted instead, and the demo friend accepts at once. */
  send(username: string): Friendship {
    if (this.friends.has(username)) return "friends";
    if (this.received.includes(username) || username === "yebeyt") {
      this.accept(username);
      return "friends";
    }
    if (!this.sent.includes(username)) this.sent.push(username);
    return "requested";
  }

  accept(username: string): void {
    this.received = this.received.filter((one) => one !== username);
    this.friends.add(username);
  }

  /** Takes every tie away: a request, a friendship, and then the person is blocked. */
  block(username: string): void {
    this.received = this.received.filter((one) => one !== username);
    this.sent = this.sent.filter((one) => one !== username);
    this.friends.delete(username);
    this.following.delete(username);
    this.blocked.add(username);
  }
}

const error = (status: number, code: string) => Response.json({ error: code }, { status });
const nothing = () => new Response(null, { status: 204 });
const hoursAgo = (hours: number): string => new Date(Date.now() - hours * 3_600_000).toISOString();

/** The account that asks: how its own row and profile read. */
export type Me = { username: string | null; displayName: string | null; avatar: unknown; visibility?: string };

type Call = { method: string; pathname: string; search: URLSearchParams; given: Record<string, unknown>; world: World; me: Me; mine: ReadonlySet<string> };

/** How the account stands with people, in the shape of the contract. */
const found = (one: Person, world: World) => ({ ...one, canPlay: one.canPlay ?? true, friendship: world.state(one.username), isFriend: world.state(one.username) === "friends" });

const row = (rank: number, one: { username: string | null; displayName: string | null; avatar: unknown }, points: number, isMe = false) => ({ rank, username: one.username, displayName: one.displayName, avatar: one.avatar, points, isMe, hidden: false });

const points: Record<string, number> = { "sara.ghazal": 2640, kian_k: 2310, "mahsa.m": 2090, aryan: 2910, bardia: 1950, paria: 1720, raha: 1610 };

/** The standings: the people ordered by points, the account's own row among them (2480). */
function standings(names: readonly string[], me: Call["me"]) {
  const rows = [...names.map((name) => ({ one: person(name)!, points: points[name]!, isMe: false })), { one: me, points: 2480, isMe: true }].sort((a, b) => b.points - a.points);
  return rows.map(({ one, points: score, isMe }, index) => row(index + 1, one, score, isMe));
}

const league = (call: Call) => {
  const rows = standings(["aryan", "sara.ghazal", "kian_k", "mahsa.m", "bardia", "paria", "raha"].filter((name) => !call.world.blocked.has(name)), call.me);
  rows.push({ rank: rows.length + 1, username: null, displayName: null, avatar: null, points: 1500, isMe: false, hidden: true });
  return { week: "2026-W47", tier: 2, endsAt: new Date(Date.now() + 2.6 * 86_400_000).toISOString(), rows, promoteCount: 5, demoteCount: 5 };
};

/** What a person did, newest first within a person: a friend or someone followed shows in the feed; others only as suggested items, from public pages. */
const feed = ({ world, search }: Call) => {
  const today = TehranDay.of(new Date()).key;
  const all = [
    { type: "repost", user: person("kian_k"), key: "/hafez/ghazal/sh3#0", at: hoursAgo(1.1) },
    { type: "daily", user: person("sara.ghazal"), date: today, tries: 2, at: hoursAgo(1 / 6) },
    { type: "like", user: person("mahsa.m"), key: "/hafez/ghazal/sh1#2", at: hoursAgo(2) },
    { type: "repost", user: person("negar"), key: "/hafez/ghazal/sh1#2", at: hoursAgo(3) },
    { type: "like", user: person("arman"), key: "/hafez/ghazal/sh3#0", at: hoursAgo(5) },
  ].filter((item) => !world.blocked.has(item.user!.username));
  const mine = all.filter((item) => world.state(item.user!.username) === "friends" || world.following.has(item.user!.username));
  const suggested = search.get("suggest") === "1" ? all.filter((item) => !mine.includes(item) && !item.user!.private) : [];
  const shown = [...mine.map((item) => ({ item, suggested: false })), ...suggested.map((item) => ({ item, suggested: true }))];
  return { items: shown.map(({ item, suggested }) => ({ ...item, user: { username: item.user!.username, displayName: item.user!.displayName, avatar: item.user!.avatar }, suggested })), nextCursor: null };
};

/** Four likes and two reposts for each couplet asked, and the account's own on top. */
const counts = ({ search, mine }: Call) =>
  Object.fromEntries(
    (search.get("keys") ?? "").split(",").filter(Boolean).map((key) => [key, { likes: 4 + Number(mine.has(`like|${key}`)), reposts: 2 + Number(mine.has(`repost|${key}`)), likedByMe: mine.has(`like|${key}`), repostedByMe: mine.has(`repost|${key}`) }]),
  );

function profile(name: string, call: Call): Response {
  if (name === call.me.username) return Response.json({ ...call.me, friendsCount: call.world.friends.size, friendship: "none", isFriend: false, canMessage: false, league: { tier: 2 }, weekPoints: 2480, visibility: call.me.visibility ?? "public", following: false, canFollow: false, canSeeActivity: true, badges: [] });
  const one = person(name);
  if (!one || call.world.blocked.has(name)) return error(404, "not_found");
  const state = call.world.state(name);
  const hidden = one.private === true && state !== "friends";
  return Response.json({
    username: one.username,
    displayName: one.displayName,
    avatar: one.avatar,
    friendsCount: one.canPlay === false ? 0 : 12,
    friendship: state,
    isFriend: state === "friends",
    canMessage: state === "friends",
    league: hidden ? null : { tier: 2 },
    weekPoints: hidden ? null : (points[name] ?? null),
    visibility: one.private ? "private" : "public",
    following: call.world.following.has(name),
    canFollow: !hidden,
    canSeeActivity: !hidden,
    badges: hidden ? [] : (one.badges ?? (name === "sara.ghazal" ? ["streak7"] : [])),
  });
}

/** Two likes or reposts and two solved days; a private page's activity is refused to anyone but a friend. */
function activity(name: string, { world, me, search }: Call): Response {
  if (name !== me.username) {
    const one = person(name);
    if (!one || world.blocked.has(name)) return error(404, "not_found");
    if (one.private && world.state(name) !== "friends") return error(403, "private");
  }
  const day = (back: number) => TehranDay.of(new Date(Date.now() - back * 86_400_000)).key;
  const items =
    search.get("kind") === "daily"
      ? [
          { type: "daily", date: day(0), tries: 2, at: hoursAgo(1) },
          { type: "daily", date: day(1), tries: 1, at: hoursAgo(30) },
        ]
      : [
          { type: "like", key: "/hafez/ghazal/sh3#0", at: hoursAgo(30) },
          { type: "repost", key: "/hafez/ghazal/sh1#2", at: hoursAgo(78) },
        ];
  return Response.json({ items, nextCursor: null });
}

/** «دنبال کن»: 409 `private` for a private page that is not a friend's, else done (idempotent). */
function follow(on: boolean, name: string, { world, me }: Call): Response {
  if (name === me.username) return error(400, "invalid_request");
  const one = person(name);
  if (!one || world.blocked.has(name)) return error(404, "not_found");
  if (on && one.private && world.state(name) !== "friends") return error(409, "private");
  if (on) world.following.add(name);
  else world.following.delete(name);
  return nothing();
}

/** Public people the account neither follows nor is a friend of (never someone blocked), with why. */
const suggestions = ({ world }: Call) => ({
  items: [["negar", "taste"], ["raha", "league"], ["arman", "friends"]]
    .filter(([name]) => !world.blocked.has(name!) && !world.following.has(name!) && world.state(name!) !== "friends")
    .map(([name, why]) => ({ username: name, displayName: person(name!)!.displayName, avatar: person(name!)!.avatar, why })),
});

/** One friend action on `name`. */
function act(kind: string, name: string, { world, me }: Call): Response {
  if (name === me.username) return error(400, "invalid_request");
  if (!person(name) || world.blocked.has(name)) return error(404, "not_found");
  switch (kind) {
    case "send":
      return Response.json({ friendship: world.send(name) });
    case "accept":
      world.accept(name);
      return Response.json({ friendship: "friends" });
    case "reject":
      world.received = world.received.filter((one) => one !== name);
      return nothing();
    case "cancel":
      world.sent = world.sent.filter((one) => one !== name);
      return nothing();
    default:
      world.friends.delete(name);
      return nothing();
  }
}

const requests = (names: readonly string[]) => ({ items: names.map((name, index) => ({ ...person(name)!, createdAt: hoursAgo(index + 1) })), nextCursor: null });

const reportReasons = ["spam", "abuse", "other"];

/** The answer for a call of friends; undefined for a path that is not theirs. */
export function friendsAnswer(call: Call): Response | undefined {
  const { method, pathname, search, given, world } = call;
  const route = `${method} ${pathname}`;
  const [, , first, second, third] = pathname.split("/");
  switch (route) {
    case "GET /v1/users/search": {
      const query = normalizeUsername(search.get("q") ?? "").replace(/^@/, "");
      if ([...query].length < 2) return error(400, "invalid_request");
      return Response.json({ items: people.filter((one) => one.username.startsWith(query) && !world.blocked.has(one.username)).map((one) => found(one, world)) });
    }
    case "GET /v1/me/friends":
      return Response.json({ items: [...world.friends].map((name) => person(name)!).map(({ username, displayName, avatar, canPlay = true }) => ({ username, displayName, avatar, canPlay })), nextCursor: null });
    case "GET /v1/me/friend-requests":
      return Response.json(requests(search.get("direction") === "outgoing" ? world.sent : world.received));
    case "GET /v1/me/unread":
      return Response.json({ total: 0, friendRequests: world.received.length });
    case "POST /v1/reports":
      return reportReasons.includes(String(given.reason)) && typeof given.username === "string" ? nothing() : error(400, "invalid_request");
    case "GET /v1/leaderboard/league":
      return Response.json(league(call));
    case "GET /v1/leaderboard/friends":
      return Response.json({ week: "2026-W47", rows: standings(["sara.ghazal", "kian_k", "mahsa.m"].filter((name) => world.friends.has(name)), call.me) });
    case "GET /v1/leaderboard/global":
      return Response.json({ week: "2026-W47", rows: [row(1, person("sara.ghazal")!, 9120), row(2, person("kian_k")!, 8800), row(3, person("mahsa.m")!, 8410)], me: row(42, call.me, 2480, true), nextCursor: null });
    case "GET /v1/feed":
      return Response.json(feed(call));
    case "GET /v1/people/suggestions":
      return Response.json(suggestions(call));
    case "GET /v1/reactions/counts":
      return Response.json(counts(call));
  }
  if (!first || !second) return undefined;
  if (method === "GET" && first === "users" && third === "activity") return activity(second, call);
  if (method === "GET" && first === "users") return profile(second, call);
  if (first === "follows" && third === undefined && (method === "POST" || method === "DELETE")) return follow(method === "POST", second, call);
  if (first === "friend-requests" && third === undefined && method === "POST") return act("send", second, call);
  if (first === "friend-requests" && third === undefined && method === "DELETE") return act("cancel", second, call);
  if (first === "friend-requests" && method === "POST" && (third === "accept" || third === "reject")) return act(third, second, call);
  if (first === "friends" && method === "DELETE") return act("unfriend", second, call);
  if (first === "blocks" && method === "PUT") {
    if (!person(second)) return error(404, "not_found");
    world.block(second);
    return nothing();
  }
  return undefined;
}
