import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { leagueGroups, leagueMembers } from "../src/db/schema.js";
import { weekOf } from "../src/week.js";
import { makeHarness, type Harness } from "./helpers.js";

let h: Harness;
beforeEach(async () => {
  h = await makeHarness();
});

type User = { token: string; id: string; username: string };
type Suggestion = { username: string; displayName: string | null; avatar: unknown; why: string };
const put = (u: User, path: string, json: unknown) => h.request(path, { method: "PUT", token: u.token, json });
const suggestions = async (u: User) => {
  const res = await h.request("/v1/people/suggestions", { token: u.token });
  expect(res.status).toBe(200);
  return ((await res.json()) as { items: Suggestion[] }).items;
};
const named = (list: Suggestion[]) => list.map((s) => `${s.username}:${s.why}`);
const publicUser = async (name: string, taste?: string[]) => {
  const u = await h.signUp(name);
  await put(u, "/v1/me/visibility", { visibility: "public" });
  if (taste) await put(u, "/v1/me/taste", { poets: taste, moods: [] });
  return u;
};
const sameLeague = async (...users: User[]) => {
  const week = weekOf(h.clock.time);
  const [group] = await h.db.insert(leagueGroups).values({ week, tier: 0, memberCount: users.length }).returning({ id: leagueGroups.id });
  await h.db.insert(leagueMembers).values(users.map((u) => ({ groupId: group!.id, userId: u.id, week })));
};

describe("PUT /v1/me/taste", () => {
  it("needs a sign-in and slugs", async () => {
    const ali = await h.signUp("ali");
    expect((await h.request("/v1/me/taste", { method: "PUT", json: { poets: [], moods: [] } })).status).toBe(401);
    expect((await put(ali, "/v1/me/taste", { poets: ["hafez"], moods: ["love"] })).status).toBe(204);
    for (const bad of [{ poets: ["Hafez!"], moods: [] }, { poets: [] }, { poets: new Array(31).fill("a"), moods: [] }, { poets: [], moods: [], other: 1 }]) {
      expect((await put(ali, "/v1/me/taste", bad)).status).toBe(400);
    }
  });
});

describe("GET /v1/people/suggestions", () => {
  it("needs a sign-in", async () => {
    expect((await h.request("/v1/people/suggestions")).status).toBe(401);
  });

  it("says why: a poet in common, the same league, a friend of a friend; in that order", async () => {
    const ali = await publicUser("ali", ["hafez", "saadi"]);
    const taste = await publicUser("taste", ["saadi"]);
    const league = await publicUser("league");
    const mutual = await publicUser("mutual");
    const via = await publicUser("via");
    await publicUser("nobody", ["rumi"]);
    await sameLeague(ali, league);
    await h.befriend(ali, via);
    await h.befriend(via, mutual);
    expect(taste.username).toBe("taste");
    expect(named(await suggestions(ali))).toEqual(["taste:taste", "league:league", "mutual:friends"]);
  });

  it("leaves out myself, friends, people I follow, people blocked either way, private pages and the house account", async () => {
    const ali = await publicUser("ali", ["hafez"]);
    const friend = await publicUser("friend", ["hafez"]);
    const followed = await publicUser("followed", ["hafez"]);
    const blocked = await publicUser("blocked", ["hafez"]);
    const blocker = await publicUser("blocker", ["hafez"]);
    const open = await publicUser("open", ["hafez"]);
    const hidden = await h.signUp("hidden");
    await put(hidden, "/v1/me/taste", { poets: ["hafez"], moods: [] });
    await h.befriend(ali, friend);
    await h.request("/v1/follows/followed", { method: "POST", token: ali.token });
    await h.request("/v1/blocks/blocked", { method: "PUT", token: ali.token });
    await h.request("/v1/blocks/ali", { method: "PUT", token: blocker.token });
    expect([friend, followed, blocked, blocker, hidden].every((u) => u.id)).toBe(true);
    await h.db.execute(sql`update users set visibility = 'public', taste_poets = '{hafez}' where is_house`);
    expect(named(await suggestions(ali))).toEqual(["open:taste"]);
    expect(open.username).toBe("open");
  });

  it("gives at most ten, the newest accounts first", async () => {
    const ali = await publicUser("ali", ["hafez"]);
    for (let i = 0; i < 12; i++) {
      h.clock.time = new Date(h.clock.time.getTime() + 1000);
      await publicUser(`p${String(i).padStart(2, "0")}`, ["hafez"]);
    }
    const list = await suggestions(ali);
    expect(list).toHaveLength(10);
    expect(list[0]!.username).toBe("p11");
  });

  it("is empty with no taste, no league and no mutual friends", async () => {
    const ali = await publicUser("ali");
    await publicUser("sara");
    expect(await suggestions(ali)).toEqual([]);
  });
});
