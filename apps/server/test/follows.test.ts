import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { dailyResults, follows, identities, users } from "../src/db/schema.js";
import { mergeEmptyAccount } from "../src/mergeAccounts.js";
import { makeHarness, type Harness } from "./helpers.js";

let h: Harness;
beforeEach(async () => {
  h = await makeHarness();
});

type User = { token: string; id: string; username: string };
const setVisibility = (u: User, visibility: string) => h.request("/v1/me/visibility", { method: "PUT", token: u.token, json: { visibility } });
const follow = (me: User, username: string, method = "POST") => h.request(`/v1/follows/${username}`, { method, token: me.token });
const pub = async (name: string) => {
  const u = await h.signUp(name);
  await setVisibility(u, "public");
  return u;
};
const rows = (follower: string, followee: string) => h.db.select().from(follows).where(and(eq(follows.followerId, follower), eq(follows.followeeId, followee)));
const profile = async (me: User, username: string) => (await h.request(`/v1/users/${username}`, { token: me.token })).json() as Promise<Record<string, unknown>>;

describe("visibility", () => {
  it("is private for a new account, and for one that existed before the column (the database default)", async () => {
    const ali = await h.signUp("ali");
    expect((await (await h.request("/v1/me", { token: ali.token })).json() as { visibility: string }).visibility).toBe("private");
    expect((await profile(ali, "ali")).visibility).toBe("private");
  });

  it("is set with PUT /v1/me/visibility, which refuses other values", async () => {
    const ali = await h.signUp("ali");
    const res = await setVisibility(ali, "public");
    expect(res.status).toBe(200);
    expect(((await res.json()) as { visibility: string }).visibility).toBe("public");
    expect((await setVisibility(ali, "everyone")).status).toBe(400);
    expect((await h.request("/v1/me/visibility", { method: "PUT", token: ali.token, json: {} })).status).toBe(400);
    expect((await h.request("/v1/me/visibility", { method: "PUT", json: { visibility: "public" } })).status).toBe(401);
  });

  it("is sent with the username, also when the username stays the same", async () => {
    const session = await h.signIn("g-new");
    const set = await h.request("/v1/me/username", { method: "PUT", token: session.accessToken, json: { username: "nima", visibility: "public" } });
    expect(((await set.json()) as { visibility: string }).visibility).toBe("public");
    const again = await h.request("/v1/me/username", { method: "PUT", token: session.accessToken, json: { username: "nima", visibility: "private" } });
    expect(((await again.json()) as { visibility: string }).visibility).toBe("private");
    expect((await h.request("/v1/me/username", { method: "PUT", token: session.accessToken, json: { username: "nima", visibility: "x" } })).status).toBe(400);
  });
});

describe("POST|DELETE /v1/follows/{username}", () => {
  it("needs a sign-in and a username", async () => {
    expect((await h.request("/v1/follows/sara", { method: "POST" })).status).toBe(401);
    const nameless = await h.signIn("nameless");
    const res = await h.request("/v1/follows/sara", { method: "POST", token: nameless.accessToken });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "username_required" });
  });

  it("follows a public page without approval, idempotently, and unfollows idempotently", async () => {
    const ali = await h.signUp("ali");
    const sara = await pub("sara");
    expect((await follow(ali, "Sara")).status).toBe(204);
    expect((await follow(ali, "sara")).status).toBe(204);
    expect(await rows(ali.id, sara.id)).toHaveLength(1);
    expect((await follow(ali, "sara", "DELETE")).status).toBe(204);
    expect((await follow(ali, "sara", "DELETE")).status).toBe(204);
    expect(await rows(ali.id, sara.id)).toHaveLength(0);
  });

  it("answers 404 for nobody, 400 for yourself", async () => {
    const ali = await pub("ali");
    expect((await follow(ali, "nobody")).status).toBe(404);
    expect((await follow(ali, "nobody", "DELETE")).status).toBe(404);
    expect((await follow(ali, "ali")).status).toBe(400);
  });

  it("answers 409 private for a private page that is not a friend's, and allows a friend", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    const res = await follow(ali, "sara");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "private" });
    await h.befriend(ali, sara);
    expect((await follow(ali, "sara")).status).toBe(204);
    expect(await rows(ali.id, sara.id)).toHaveLength(1);
  });

  it("answers 404 when either has blocked the other", async () => {
    const ali = await h.signUp("ali");
    const sara = await pub("sara");
    const reza = await pub("reza");
    await h.request("/v1/blocks/sara", { method: "PUT", token: ali.token });
    await h.request("/v1/blocks/ali", { method: "PUT", token: reza.token });
    expect((await follow(ali, "sara")).status).toBe(404);
    expect((await follow(ali, "reza")).status).toBe(404);
    expect((await follow(ali, "sara", "DELETE")).status).toBe(404);
    expect(sara.id).toBeDefined();
  });

  it("is removed from non-friends when the page goes private, and kept for friends", async () => {
    const ali = await h.signUp("ali");
    const nima = await h.signUp("nima");
    const sara = await pub("sara");
    await follow(ali, "sara");
    await follow(nima, "sara");
    await h.befriend(nima, sara);
    expect((await setVisibility(sara, "private")).status).toBe(200);
    expect(await rows(ali.id, sara.id)).toHaveLength(0);
    expect(await rows(nima.id, sara.id)).toHaveLength(1);
    expect((await follow(ali, "sara")).status).toBe(409);
  });

  it("is removed when a friendship with a private page ends, and kept for a public one", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    const reza = await pub("reza");
    await h.befriend(ali, sara);
    await h.befriend(ali, reza);
    await follow(ali, "sara");
    await follow(ali, "reza");
    await h.request("/v1/friends/sara", { method: "DELETE", token: ali.token });
    await h.request("/v1/friends/reza", { method: "DELETE", token: ali.token });
    expect(await rows(ali.id, sara.id)).toHaveLength(0);
    expect(await rows(ali.id, reza.id)).toHaveLength(1);
  });

  it("is removed both ways when someone blocks", async () => {
    const ali = await pub("ali");
    const sara = await pub("sara");
    await follow(ali, "sara");
    await follow(sara, "ali");
    await h.request("/v1/blocks/sara", { method: "PUT", token: ali.token });
    expect(await rows(ali.id, sara.id)).toHaveLength(0);
    expect(await rows(sara.id, ali.id)).toHaveLength(0);
  });

  it("goes with the account when it is deleted", async () => {
    const ali = await pub("ali");
    const sara = await pub("sara");
    await follow(ali, "sara");
    await follow(sara, "ali");
    await h.request("/v1/me", { method: "DELETE", token: sara.token });
    expect(await h.db.select().from(follows)).toHaveLength(0);
  });

  it("moves with an empty account that is merged into a named one", async () => {
    const real = await pub("real");
    const target = await pub("target");
    const empty = await h.signIn("g-empty");
    await h.db.insert(follows).values({ followerId: empty.user.id, followeeId: target.id });
    await h.db.insert(follows).values({ followerId: target.id, followeeId: empty.user.id });
    await h.db.update(identities).set({ provider: "apple" }).where(eq(identities.userId, empty.user.id)); // one account never holds two sign-ins of one provider
    const [identity] = await h.db.select().from(identities).where(eq(identities.userId, empty.user.id));
    expect(await mergeEmptyAccount(h.db, identity!.id, empty.user.id, real.id)).toBe(real.id);
    expect(await rows(real.id, target.id)).toHaveLength(1);
    expect(await rows(target.id, real.id)).toHaveLength(1);
    expect(await h.db.select().from(users).where(eq(users.id, empty.user.id))).toHaveLength(0);
  });
});

describe("GET /v1/users/{username}", () => {
  it("tells a stranger about a public page: following, canFollow, canSeeActivity, no counts of followers", async () => {
    const ali = await h.signUp("ali");
    await pub("sara");
    let p = await profile(ali, "sara");
    expect(p).toMatchObject({ visibility: "public", following: false, canFollow: true, canSeeActivity: true, badges: [] });
    expect(Object.keys(p).filter((k) => /follower|following.?count/i.test(k))).toEqual([]);
    await follow(ali, "sara");
    p = await profile(ali, "sara");
    expect(p.following).toBe(true);
  });

  it("shows a stranger only the lock of a private page, and a friend everything", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    expect(await profile(ali, "sara")).toMatchObject({ visibility: "private", following: false, canFollow: false, canSeeActivity: false, badges: [] });
    await h.befriend(ali, sara);
    expect(await profile(ali, "sara")).toMatchObject({ visibility: "private", canFollow: true, canSeeActivity: true });
  });

  it("is open to oneself, who cannot follow oneself", async () => {
    const ali = await h.signUp("ali");
    expect(await profile(ali, "ali")).toMatchObject({ canFollow: false, canSeeActivity: true, following: false });
  });

  it("lists the badges the server can tell: seven solved days in a row", async () => {
    const ali = await h.signUp("ali");
    const sara = await pub("sara");
    const solve = (date: string) => h.db.insert(dailyResults).values({ userId: sara.id, date, solved: true, tries: 1 });
    for (const date of ["2026-05-27", "2026-05-28", "2026-05-29", "2026-05-30", "2026-05-31", "2026-06-01"]) await solve(date);
    expect((await profile(ali, "sara")).badges).toEqual([]);
    await solve("2026-05-26");
    expect((await profile(ali, "sara")).badges).toEqual(["streak7"]);
  });
});
