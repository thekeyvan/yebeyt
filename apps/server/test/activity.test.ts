import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { games, moshMoves, privacySettings, reactions, users } from "../src/db/schema.js";
import { makeHarness, type Harness } from "./helpers.js";

let h: Harness;
beforeEach(async () => {
  h = await makeHarness();
});

type User = { token: string; id: string; username: string };
type Item = { type: string; user: { username: string }; key?: string; date?: string; tries?: number; at: string; suggested: boolean };
const tick = (seconds = 1) => (h.clock.time = new Date(h.clock.time.getTime() + seconds * 1000));
const put = (u: User, path: string, json: unknown) => h.request(path, { method: "PUT", token: u.token, json });
const like = (u: User, key: string) => h.request(`/v1/reactions/like?key=${encodeURIComponent(key)}`, { method: "PUT", token: u.token });
const solve = (u: User, date = "2026-06-01") => h.request("/v1/daily", { method: "POST", token: u.token, json: { date, solved: true, tries: 2 } });
const activity = (me: User, username: string, kind: string, cursor?: string) =>
  h.request(`/v1/users/${username}/activity?kind=${kind}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, { token: me.token });
const feed = async (u: User, suggest = false) => ((await (await h.request(`/v1/feed${suggest ? "?suggest=1" : ""}`, { token: u.token })).json()) as { items: Item[]; nextCursor: string | null }).items;

/** A public page that shows its likes and daily puzzles to everyone. */
const open = async (u: User) => {
  await put(u, "/v1/me/visibility", { visibility: "public" });
  await put(u, "/v1/me/privacy", { reactionsAudience: "everyone", dailyAudience: "everyone" });
};
const audiences = ["everyone", "friends", "me"] as const;
const visibilities = ["public", "private"] as const;
const relations = ["self", "friend", "stranger"] as const;
/** The rule of the board: I see my own; `me` hides it from the rest; `friends` is for friends; `everyone` is for anyone while the page is public. */
const allowed = (audience: string, visibility: string, relation: string) =>
  relation === "self" || (audience !== "me" && (relation === "friend" || (audience === "everyone" && visibility === "public")));

describe("activity and feed by visibility, setting and relation", () => {
  for (const visibility of visibilities)
    for (const audience of audiences)
      for (const relation of relations) {
        const expected = allowed(audience, visibility, relation);
        it(`${visibility} page, setting ${audience}, seen by ${relation}: ${expected ? "shown" : "hidden"}`, async () => {
          const owner = await h.signUp("owner");
          const friend = await h.signUp("friend");
          const stranger = await h.signUp("stranger");
          await h.befriend(owner, friend);
          await put(owner, "/v1/me/visibility", { visibility });
          await put(owner, "/v1/me/privacy", { reactionsAudience: audience, dailyAudience: audience });
          await like(owner, "/hafez/ghazal/sh3#0");
          await solve(owner);
          const viewer = { self: owner, friend, stranger }[relation];
          if (relation === "stranger" && visibility === "public") await h.request("/v1/follows/owner", { method: "POST", token: stranger.token });

          for (const [kind, type] of [["reactions", "like"], ["daily", "daily"]] as const) {
            const res = await activity(viewer, "owner", kind);
            expect(res.status).toBe(expected ? 200 : 403);
            if (expected) expect(((await res.json()) as { items: { type: string }[] }).items.map((i) => i.type)).toEqual([type]);
            else expect(await res.json()).toEqual({ error: "private" });
          }
          if (relation !== "self") {
            const items = await feed(viewer);
            const followed = relation === "friend" || visibility === "public";
            expect(items.filter((i) => i.user.username === "owner" && !i.suggested).map((i) => i.type).sort()).toEqual(expected && followed ? ["daily", "like"] : []);
          }
        });
      }

  it("uses the defaults of a person who stored nothing: everything for friends, also while the page is public", async () => {
    const owner = await h.signUp("owner");
    const stranger = await h.signUp("stranger");
    const friend = await h.signUp("friend");
    await h.befriend(owner, friend);
    await like(owner, "/a/b#1");
    await put(owner, "/v1/me/visibility", { visibility: "public" });
    expect((await activity(stranger, "owner", "reactions")).status).toBe(403);
    expect((await activity(stranger, "owner", "daily")).status).toBe(403);
    expect((await activity(friend, "owner", "reactions")).status).toBe(200);
    await put(owner, "/v1/me/privacy", { reactionsAudience: "everyone" });
    expect((await activity(stranger, "owner", "reactions")).status).toBe(200);
  });
});

describe("GET /v1/users/{username}/activity", () => {
  it("needs a sign-in, a kind, and a person who is there and not blocked", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await put(sara, "/v1/me/visibility", { visibility: "public" });
    expect((await h.request("/v1/users/sara/activity?kind=daily")).status).toBe(401);
    expect((await activity(ali, "sara", "other")).status).toBe(400);
    expect((await h.request("/v1/users/sara/activity", { token: ali.token })).status).toBe(400);
    expect((await h.request("/v1/users/sara/activity?kind=daily&cursor=junk", { token: ali.token })).status).toBe(400);
    expect((await activity(ali, "nobody", "daily")).status).toBe(404);
    await h.request("/v1/blocks/sara", { method: "PUT", token: ali.token });
    expect((await activity(ali, "sara", "daily")).status).toBe(404);
  });

  it("pages 30 at a time, newest first, with every like once", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await open(sara);
    for (let i = 0; i < 35; i++) {
      tick();
      await like(sara, `/a/b#${i}`);
    }
    const first = (await (await activity(ali, "sara", "reactions")).json()) as { items: { key: string }[]; nextCursor: string };
    expect(first.items).toHaveLength(30);
    expect(first.items[0]!.key).toBe("/a/b#34");
    const second = (await (await activity(ali, "sara", "reactions", first.nextCursor)).json()) as { items: { key: string }[]; nextCursor: null };
    expect(second.items.map((i) => i.key)).toEqual(["/a/b#4", "/a/b#3", "/a/b#2", "/a/b#1", "/a/b#0"]);
    expect(second.nextCursor).toBeNull();
  });

  it("lists only solved daily puzzles, with their tries", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await open(sara);
    await solve(sara);
    await h.request("/v1/daily", { method: "POST", token: sara.token, json: { date: "2026-05-31", solved: false, tries: 3 } });
    const { items } = (await (await activity(ali, "sara", "daily")).json()) as { items: Item[] };
    expect(items).toEqual([{ type: "daily", date: "2026-06-01", tries: 2, at: "2026-06-01T12:00:00.000Z" }]);
  });
});

describe("badges from the server's data", () => {
  it("gives firstMosh to someone who played a move", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await put(sara, "/v1/me/visibility", { visibility: "public" });
    const [game] = await h.db.insert(games).values({ kind: "mosh", turnSeconds: 30, code: "ABCD", createdBy: sara.id }).returning({ id: games.id });
    await h.db.insert(moshMoves).values({ gameId: game!.id, n: 1, userId: sara.id, key: "/a/b#1", m1: "x", m2: "y" });
    const profile = (await (await h.request("/v1/users/sara", { token: ali.token })).json()) as { badges: string[] };
    expect(profile.badges).toEqual(["firstMosh"]);
  });
});

describe("the feed fills up with suggestions", () => {
  const publicUser = async (name: string) => {
    const u = await h.signUp(name);
    await open(u);
    return u;
  };
  const kinds = (items: Item[]) => items.map((i) => `${i.user.username}:${i.type}:${i.suggested}`);

  it("adds items of public strangers after the real ones, marked suggested, the most reacted-to couplet first (the newest on a tie), one a person", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await h.befriend(ali, sara);
    const nima = await publicUser("nima");
    const reza = await publicUser("reza");
    const mina = await publicUser("mina");
    await like(sara, "/hafez/ghazal/sh3#0");
    tick();
    await like(nima, "/a/quiet#1");
    tick();
    await like(reza, "/a/popular#1");
    await like(reza, "/a/popular#2"); // one item a person: reza's more popular couplet wins
    tick();
    await like(mina, "/a/popular#1");
    // Three likes in the last 48 hours on the popular couplet (sara's is her own, real item); the quiet one has one.
    await h.db.insert(reactions).values([{ userId: sara.id, key: "/a/popular#1", kind: "like", createdAt: h.clock.time }]);
    const items = await feed(ali, true);
    expect(kinds(items)).toEqual(["sara:like:false", "sara:like:false", "mina:like:true", "reza:like:true", "nima:like:true"]);
  });

  it("leaves out private pages, blocked people, people already followed, friends' repeats and settings that are not for everyone", async () => {
    const ali = await h.signUp("ali");
    const hidden = await h.signUp("hidden"); // private
    const blocked = await publicUser("blocked");
    const blocker = await publicUser("blocker");
    const followed = await publicUser("followed");
    const shy = await publicUser("shy");
    const open = await publicUser("open");
    for (const u of [hidden, blocked, blocker, followed, shy, open]) await like(u, `/x/${u.username}#1`);
    await put(shy, "/v1/me/privacy", { reactionsAudience: "friends" });
    await h.request("/v1/blocks/blocked", { method: "PUT", token: ali.token });
    await h.request("/v1/blocks/ali", { method: "PUT", token: blocker.token });
    await h.request("/v1/follows/followed", { method: "POST", token: ali.token });
    const items = await feed(ali, true);
    expect(kinds(items)).toEqual(["followed:like:false", "open:like:true"]);
  });

  it("adds nothing unless the app asks with suggest=1", async () => {
    const ali = await h.signUp("ali");
    const nima = await publicUser("nima");
    await like(nima, "/a/b#1");
    expect(await feed(ali)).toEqual([]);
    expect(kinds(await feed(ali, true))).toEqual(["nima:like:true"]);
  });

  it("includes the house account when it is public and has activity", async () => {
    const ali = await h.signUp("ali");
    const [house] = await h.db.select().from(users).where(eq(users.isHouse, true));
    await h.db.update(users).set({ visibility: "public" }).where(eq(users.isHouse, true));
    await h.db.insert(privacySettings).values({
      userId: house!.id, keptVisibility: "friends", dailyVisibility: "everyone", reactionsVisibility: "everyone",
      showOnline: true, inGlobalLeaderboard: false, messagesFrom: "friends", gameInvitesFrom: "all", allowReposts: true,
    });
    await h.db.insert(reactions).values({ userId: house!.id, key: "/hafez/ghazal/sh3#0", kind: "like", createdAt: h.clock.time });
    expect(kinds(await feed(ali, true))).toEqual(["yebeyt:like:true"]);
  });

  it("adds nothing once ten items are from the last week, nor on the next page, and counts only fresh items", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await h.befriend(ali, sara);
    const nima = await publicUser("nima");
    await like(nima, "/a/b#1");
    for (let i = 0; i < 9; i++) {
      tick();
      await like(sara, `/s/t#${i}`);
    }
    // Nine fresh items: filled up to ten with one suggestion.
    expect((await feed(ali, true)).filter((i) => i.suggested)).toHaveLength(1);
    tick();
    await like(sara, "/s/t#9");
    expect((await feed(ali, true)).filter((i) => i.suggested)).toHaveLength(0);
    // Old items do not count: a feed of ten likes from a month ago is filled up again.
    const mina = await h.signUp("mina");
    const rita = await h.signUp("rita");
    await h.befriend(mina, rita);
    for (let i = 0; i < 10; i++) await h.db.insert(reactions).values({ userId: rita.id, key: `/o/ld#${i}`, kind: "like", createdAt: new Date("2026-04-01T00:00:00Z") });
    const itemsOfMina = await feed(mina, true);
    expect(itemsOfMina.filter((i) => i.suggested).map((i) => i.user.username)).toEqual(["nima"]);
    expect(itemsOfMina.filter((i) => !i.suggested)).toHaveLength(10);
  });

  it("follows give the real items: after unfollow they go, a friend counts as followed", async () => {
    const ali = await h.signUp("ali");
    const nima = await publicUser("nima");
    await like(nima, "/a/b#1");
    expect(kinds(await feed(ali, true))).toEqual(["nima:like:true"]);
    await h.request("/v1/follows/nima", { method: "POST", token: ali.token });
    expect(kinds(await feed(ali, true))).toEqual(["nima:like:false"]);
    await h.request("/v1/follows/nima", { method: "DELETE", token: ali.token });
    expect(kinds(await feed(ali, true))).toEqual(["nima:like:true"]);
  });
});
