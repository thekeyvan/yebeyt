import { and, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { blocks, friendRequests, friendships, games, identities, messages, users } from "../src/db/schema.js";
import { HOUSE_COUPLETS } from "../src/house.js";
import { makeHarness, type Harness } from "./helpers.js";

const PASSWORD = "tester-password-for-tests";
let h: Harness;

beforeEach(async () => {
  h = await makeHarness();
  h.deps.config.reviewPassword = PASSWORD;
});

type Session = { accessToken: string; refreshToken: string; user: { id: string; username: string | null; displayName: string | null; avatar: unknown; visibility: string; providers: string[] } };
const signInRes = (username: string, password = PASSWORD, ip = "198.51.100.7") => h.request("/v1/auth/review", { method: "POST", json: { username, password }, headers: { "x-real-ip": ip } });
const signIn = async (login = "demo.apple"): Promise<Session> => {
  const res = await signInRes(login);
  expect(res.status).toBe(200);
  return res.json();
};
const get = async (token: string, path: string) => {
  const res = await h.request(path, { token });
  expect(res.status, path).toBe(200);
  return res.json() as Promise<any>;
};
const count = async (table: any) => (await h.db.select({ n: sql<number>`count(*)::int` }).from(table))[0]!.n;

describe("the testers sign in", () => {
  it("cannot without REVIEW_PASSWORD (404), and every failure is the same 401 that makes nothing", async () => {
    h.deps.config.reviewPassword = null;
    expect((await signInRes("demo.apple")).status).toBe(404);
    h.deps.config.reviewPassword = PASSWORD;
    for (const [name, password] of [["demo.apple", "nope-nope-nope"], ["someone", PASSWORD], ["demo.sara", PASSWORD], ["demo.omid", PASSWORD]]) {
      const res = await signInRes(name!, password);
      expect([res.status, await res.json()]).toEqual([401, { error: "invalid_token" }]);
    }
    expect((await signInRes("demo.apple", "")).status).toBe(400);
    expect(await count(users)).toBe(1);
  });

  it("closes an address after 5 wrong tries, for that address only, and logs no credential", async () => {
    for (let i = 0; i < 5; i++) expect((await signInRes("demo.apple", `wrong-${i}`)).status).toBe(401);
    expect((await signInRes("demo.apple", "wrong-6")).status).toBe(429);
    expect((await signInRes("demo.apple")).status).toBe(429);
    for (let i = 0; i < 40; i++) await signInRes("demo.apple", "wrong", `203.0.113.${i}`); // strangers failing elsewhere never shut out the right password
    expect((await signInRes("demo.apple", PASSWORD, "192.0.2.1")).status).toBe(200);
    h.clock.time = new Date(h.clock.time.getTime() + 16 * 60_000);
    expect((await signInRes("demo.apple")).status).toBe(200);
    expect(h.logs.join("\n")).not.toMatch(/wrong-|tester-password/);
  });

  it("with the login demo.apple or demo.google, as a user with a username, a face, a public page and an email identity of its own kind", async () => {
    for (const [login, name] of [["demo.apple", "demo.apple"], ["DEMO.GOOGLE", "demo.google"]] as const) {
      const s = await signIn(login);
      expect(s.user).toMatchObject({ username: name, visibility: "public", providers: ["google"] });
      expect(s.user.avatar).not.toBeNull();
      expect((await h.request("/v1/auth/refresh", { method: "POST", json: { refreshToken: s.refreshToken } })).status).toBe(200);
    }
    const rows = await h.db.select().from(identities);
    expect(rows.map((r) => [r.provider, r.subject, r.email]).sort()).toEqual([["google", "review:apple", null], ["google", "review:google", null]]);
  });

  it("keep working when one has renamed itself, and the old name stays reserved", async () => {
    const s = await signIn("demo.apple");
    const next = await h.request("/v1/me/username", { method: "PUT", token: s.accessToken, json: { username: "apple_tester" } });
    expect(next.status).toBe(200);
    const again = await signIn("demo.apple");
    expect(again.user.id).toBe(s.user.id);
    expect(again.user.username).toBe("apple_tester");
    const real = await h.signIn("real-1");
    expect((await h.request("/v1/me/username", { method: "PUT", token: real.accessToken, json: { username: "demo.apple" } })).status).toBe(400);
  });
});

describe("the seeded testers", () => {
  it("are friends with each other, the house and two companions, with chats, unread messages and couplets of the deck", async () => {
    const s = await signIn("demo.apple");
    const friends = await get(s.accessToken, "/v1/me/friends");
    expect(friends.items.map((f: any) => f.username).sort()).toEqual(["demo.google", "demo.kian", "demo.sara", "yebeyt"]);
    const chats = await get(s.accessToken, "/v1/conversations");
    expect(chats.items.map((c: any) => c.other.username).sort()).toEqual(["demo.google", "demo.kian", "demo.sara", "yebeyt"]);
    const by = (name: string) => chats.items.find((c: any) => c.other.username === name);
    expect([by("demo.sara").unread, by("demo.kian").unread, by("yebeyt").unread, by("demo.google").unread]).toEqual([2, 2, 0, 0]);
    const thread = (await get(s.accessToken, `/v1/conversations/${by("demo.google").id}/messages`)).items as any[];
    expect(thread.some((m) => m.fromMe && m.kind === "text")).toBe(true);
    expect(thread.some((m) => !m.fromMe && m.kind === "text")).toBe(true);
    expect(thread.some((m) => m.kind === "game" && m.payload.event === "game_invite")).toBe(true);
    for (const c of chats.items) for (const m of (await get(s.accessToken, `/v1/conversations/${c.id}/messages`)).items.filter((m: any) => m.key)) expect(h.deps.data.byKey.has(m.key)).toBe(true);
    expect(await get(s.accessToken, "/v1/me/unread")).toMatchObject({ total: 4, friendRequests: 1 });
  });

  it("have a waiting request from Omid, kept couplets, likes, a shared divan together and a game where it is demo.apple's turn", async () => {
    const s = await signIn("demo.apple");
    expect((await get(s.accessToken, "/v1/me/friend-requests?direction=incoming")).items.map((r: any) => r.username)).toEqual(["demo.omid"]);
    expect((await get(s.accessToken, "/v1/me/divan")).items.length).toBeGreaterThanOrEqual(5);
    const divans = await get(s.accessToken, "/v1/shared-divans");
    expect(divans.items).toHaveLength(1);
    expect((await get(s.accessToken, `/v1/shared-divans/${divans.items[0].id}/items`)).items).toHaveLength(4);
    const mine = await get(s.accessToken, "/v1/me/games");
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]).toMatchObject({ kind: "mosh", status: "active", turn: { username: "demo.apple" } });
    expect(mine.items[0].players.map((p: any) => p.username).sort()).toEqual(["demo.apple", "demo.google"]);
    const other = await signIn("demo.google");
    expect((await get(other.accessToken, "/v1/me/games")).items[0].id).toBe(mine.items[0].id);
    for (const k of HOUSE_COUPLETS) expect(h.deps.data.byKey.has(k)).toBe(true);
  });

  it("send nothing: no push, no live event, no score", async () => {
    await signIn();
    const apple = (await h.db.select({ id: users.id }).from(users).where(eq(users.username, "demo.apple")))[0]!.id;
    const events: unknown[] = [];
    h.deps.hub.add(apple, (e) => events.push(e));
    await signIn("demo.google");
    await signIn("demo.apple");
    expect(events).toEqual([]);
    expect(h.pushed).toEqual([]);
    expect(await count(sql`score_events`)).toBe(0);
  });
});

describe("signing in again", () => {
  it("makes nothing twice, also when sign-ins run at once", async () => {
    await signIn("demo.apple");
    await signIn("demo.google");
    const sizes = () => Promise.all([users, friendships, friendRequests, messages, games].map(count));
    const before = await sizes();
    await Promise.all([signIn("demo.apple"), signIn("demo.google"), signIn("demo.apple")]);
    expect(await sizes()).toEqual(before);
    expect(await h.db.select().from(users).where(eq(users.username, "demo.sara"))).toHaveLength(1);
  });

  it("lifts a block, restores a friendship, a deleted message and the waiting request", async () => {
    const s = await signIn("demo.apple");
    expect((await h.request("/v1/blocks/demo.sara", { method: "PUT", token: s.accessToken })).status).toBeLessThan(300);
    expect((await h.request("/v1/blocks/demo.google", { method: "PUT", token: s.accessToken })).status).toBeLessThan(300);
    expect((await h.request("/v1/friends/demo.kian", { method: "DELETE", token: s.accessToken })).status).toBeLessThan(300);
    await h.request("/v1/friend-requests/demo.omid/accept", { method: "POST", token: s.accessToken });
    const [one] = await h.db.select({ id: messages.id }).from(messages).where(eq(messages.text, "سلام یه بیت"));
    expect((await h.request(`/v1/messages/${one!.id}`, { method: "DELETE", token: s.accessToken })).status).toBeLessThan(300);

    const again = await signIn("demo.apple");
    expect(await count(blocks)).toBe(0);
    expect((await get(again.accessToken, "/v1/me/friends")).items.map((f: any) => f.username).sort()).toEqual(["demo.google", "demo.kian", "demo.sara", "yebeyt"]);
    expect((await get(again.accessToken, "/v1/me/friend-requests?direction=incoming")).items.map((r: any) => r.username)).toEqual(["demo.omid"]);
    const house = (await get(again.accessToken, "/v1/conversations")).items.find((c: any) => c.other.username === "yebeyt");
    expect(((await get(again.accessToken, `/v1/conversations/${house.id}/messages`)).items as any[]).find((m) => m.text === "سلام یه بیت")).toBeTruthy();
  });

  it("never replaces a game the two may be playing, and makes a new one only when none is live", async () => {
    const s = await signIn("demo.apple");
    const [g] = (await get(s.accessToken, "/v1/me/games")).items;
    for (let i = 0; i < 3; i++) await signIn(i % 2 ? "demo.apple" : "demo.google");
    expect((await get(s.accessToken, "/v1/me/games")).items.map((x: any) => x.id)).toEqual([g.id]);
    h.clock.time = new Date(h.clock.time.getTime() + 25 * 3_600_000); // out of time: it ends when read
    const again = await signIn("demo.apple");
    const live = (await get(again.accessToken, "/v1/me/games")).items.filter((x: any) => x.status === "active");
    expect(live).toHaveLength(1);
    expect(live[0].id).not.toBe(g.id);
    expect(live[0].turn.username).toBe("demo.apple");
  });

  it("makes everything again after a tester deleted its account", async () => {
    const s = await signIn("demo.google");
    expect((await h.request("/v1/me", { method: "DELETE", token: s.accessToken })).status).toBe(204);
    expect(await h.db.select().from(users).where(eq(users.username, "demo.google"))).toHaveLength(0);
    const again = await signIn("demo.google");
    expect(again.user.id).not.toBe(s.user.id);
    expect((await get(again.accessToken, "/v1/conversations")).items).toHaveLength(4);
    expect((await get(again.accessToken, "/v1/me/friends")).items).toHaveLength(4);
    expect((await get(again.accessToken, "/v1/me/games")).items).toHaveLength(1);
    const apple = await signIn("demo.apple");
    expect((await get(apple.accessToken, "/v1/me/friends")).items.map((f: any) => f.username)).toContain("demo.google");
  });

  it("still signs in when one part of the seeding fails, with one generic line", async () => {
    await h.db.execute(sql`create or replace function fail_games() returns trigger language plpgsql as $$ begin raise exception 'no'; end $$`);
    await h.db.execute(sql`create trigger fail_games before insert on games for each row execute function fail_games()`);
    try {
      const s = await signIn();
      expect((await get(s.accessToken, "/v1/me/friends")).items.length).toBe(4);
      expect((await get(s.accessToken, "/v1/me/games")).items).toEqual([]);
      expect(h.logs.filter((l) => l.includes("review account seeding failed"))).toHaveLength(1);
    } finally {
      await h.db.execute(sql`drop trigger fail_games on games`);
    }
  });
});

describe("the testers and the companions stay hidden from real people", () => {
  it("have no sign-in a person could use: companions have no identity, and the tester names cannot be taken", async () => {
    await signIn();
    const rows = await h.db.select().from(users).where(sql`${users.username} in ('demo.kian', 'demo.omid', 'demo.sara')`);
    expect(rows).toHaveLength(3);
    for (const r of rows) {
      expect(r.visibility).toBe("private");
      expect(await h.db.select().from(identities).where(eq(identities.userId, r.id))).toEqual([]);
    }
    const real = await h.signIn("real-1");
    for (const name of ["demo.sara", "demo.apple", "demo.google", "demo.anything"]) {
      expect((await h.request("/v1/me/username", { method: "PUT", token: real.accessToken, json: { username: name } })).status).toBe(400);
    }
  });

  it("do not show in search, suggestions, the feed, the leaderboards or contacts", async () => {
    await signIn("demo.apple");
    const real = await h.signUp("realperson");
    await h.request("/v1/me/visibility", { method: "PUT", token: real.token, json: { visibility: "public" } });
    await h.request("/v1/friend-requests/yebeyt", { method: "POST", token: real.token });
    for (const q of ["demo", "demo.sa", "demo.ap", "demo.go"]) expect((await get(real.token, `/v1/users/search?q=${q}`)).items).toEqual([]);
    expect(JSON.stringify(await get(real.token, "/v1/people/suggestions"))).not.toContain("demo.");
    expect(JSON.stringify(await get(real.token, "/v1/feed?suggest=1"))).not.toContain("demo.");
    for (const board of ["friends", "global", "league"]) expect(JSON.stringify(await get(real.token, `/v1/leaderboard/${board}`))).not.toContain("demo.");
    const found = await h.request("/v1/people/contacts", { method: "POST", token: real.token, json: { hashes: ["a".repeat(64)] } });
    expect(await found.json()).toEqual({ items: [] });
  });

  it("find each other, and their own friends", async () => {
    const s = await signIn("demo.apple");
    expect((await get(s.accessToken, "/v1/users/search?q=demo.go")).items.map((i: any) => i.username)).toEqual(["demo.google"]);
    expect((await get(s.accessToken, "/v1/users/search?q=demo.sa")).items.map((i: any) => i.username)).toEqual(["demo.sara"]);
  });
});
