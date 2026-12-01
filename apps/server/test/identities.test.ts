import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { identities, scoreEvents, sessions, users } from "../src/db/schema.js";
import { makeHarness, NONCE, type Harness } from "./helpers.js";

let h: Harness;
beforeEach(async () => {
  h = await makeHarness();
});

type Session = { accessToken: string; refreshToken: string; user: { id: string; username: string | null; providers: string[] } };
const gmail = (e: string) => ({ email: e, email_verified: true });
const google = async (sub: string, claims: Record<string, unknown> = {}) => {
  const res = await h.request("/v1/auth/google", { method: "POST", json: { idToken: await h.googleToken(sub, {}, claims) } });
  expect(res.status).toBe(200);
  return (await res.json()) as Session;
};
const apple = async (sub: string, claims: Record<string, unknown> = {}, code?: string) => {
  const res = await h.request("/v1/auth/apple", { method: "POST", json: { identityToken: await h.appleToken(sub, claims), nonce: NONCE, ...(code ? { authorizationCode: code } : {}) } });
  expect(res.status).toBe(200);
  return (await res.json()) as Session;
};
const name = async (s: Session, username: string) => {
  expect((await h.request("/v1/me/username", { method: "PUT", token: s.accessToken, json: { username } })).status).toBe(200);
};
const linkApple = async (token: string, sub: string, claims: Record<string, unknown> = {}, code?: string) =>
  h.request("/v1/me/identities", { method: "POST", token, json: { provider: "apple", identityToken: await h.appleToken(sub, claims), nonce: NONCE, ...(code ? { authorizationCode: code } : {}) } });
const linkGoogle = async (token: string, sub: string, claims: Record<string, unknown> = {}) =>
  h.request("/v1/me/identities", { method: "POST", token, json: { provider: "google", idToken: await h.googleToken(sub, {}, claims) } });
const list = async (token: string) => ((await (await h.request("/v1/me/identities", { token })).json()) as { items: { provider: string; email: string | null; relay: boolean; createdAt: string }[] }).items;
const userCount = async () => (await h.db.select().from(users).where(eq(users.isHouse, false))).length;

describe("GET /v1/me/identities", () => {
  it("lists my sign-ins oldest first with email and relay flag, never the subject", async () => {
    const g = await google("g1", gmail("ali@gmail.com"));
    expect((await linkApple(g.accessToken, "a1", { email: "x@privaterelay.appleid.com", email_verified: "true" })).status).toBe(200);
    const res = await h.request("/v1/me/identities", { token: g.accessToken });
    const text = await res.text();
    expect(text).not.toContain("g1");
    expect(text).not.toContain("a1");
    const items = JSON.parse(text).items;
    expect(items.map((i: { provider: string }) => i.provider)).toEqual(["google", "apple"]);
    expect(items[0]).toMatchObject({ email: "ali@gmail.com", relay: false });
    expect(items[1]).toMatchObject({ email: "x@privaterelay.appleid.com", relay: true });
  });
  it("has null email when the provider gave none, and needs a session", async () => {
    const g = await google("g1");
    expect((await list(g.accessToken))[0]).toMatchObject({ email: null, relay: false });
    expect((await h.request("/v1/me/identities")).status).toBe(401);
  });
});

describe("POST /v1/me/identities", () => {
  it("a guest is refused", async () => {
    expect((await h.request("/v1/me/identities", { method: "POST", json: { provider: "google", idToken: "x" } })).status).toBe(401);
  });

  it("rejects a bad token and a bad body", async () => {
    const g = await google("g1");
    expect((await h.request("/v1/me/identities", { method: "POST", token: g.accessToken, json: { provider: "apple", identityToken: "nope", nonce: NONCE } })).status).toBe(401);
    expect((await h.request("/v1/me/identities", { method: "POST", token: g.accessToken, json: { provider: "twitter" } })).status).toBe(400);
  });

  it("an unknown identity joins my account, with its sealed Apple token", async () => {
    const g = await google("g1", gmail("ali@gmail.com"));
    h.fetchMock.mockResolvedValueOnce(Response.json({ refresh_token: "apple-refresh-linked" }));
    const res = await linkApple(g.accessToken, "a1", { email: "other@example.com", email_verified: "true" }, "code");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { linked: boolean; switched: boolean; accessToken?: string; user: { id: string; providers: string[] } };
    expect(body).toMatchObject({ linked: true, switched: false });
    expect(body.accessToken).toBeUndefined();
    expect(body.user.id).toBe(g.user.id);
    expect(body.user.providers).toEqual(["apple", "google"]);
    expect(await userCount()).toBe(1);
    const [row] = await h.db.select().from(identities).where(eq(identities.subject, "a1"));
    expect(row).toMatchObject({ email: "other@example.com", emailLinkable: true });
    expect(row!.emailSha256).toHaveLength(64);
    expect(row!.appleRefreshToken).not.toBeNull();
  });

  it("an identity that is already mine changes nothing", async () => {
    const g = await google("g1");
    await linkApple(g.accessToken, "a1");
    const before = await h.db.select().from(identities);
    const res = await linkApple(g.accessToken, "a1");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ linked: true, switched: false });
    expect(await h.db.select().from(identities)).toEqual(before);
  });

  it("an empty account with only the other provider merges into mine", async () => {
    const me = await google("g1");
    await name(me, "ali");
    const empty = await apple("a1");
    const res = await linkApple(me.accessToken, "a1");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ linked: true, switched: false });
    expect(await userCount()).toBe(1);
    expect((await list(me.accessToken)).map((i) => i.provider)).toEqual(["google", "apple"]);
    expect((await h.request("/v1/me", { token: empty.accessToken })).status).toBe(401);
  });

  it("two empty accounts: theirs moves into mine", async () => {
    const me = await google("g1");
    await apple("a1");
    const res = await linkApple(me.accessToken, "a1");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ linked: true, switched: false });
    expect(await userCount()).toBe(1);
  });

  it("I am empty and theirs has a username: mine moves into theirs with a new session", async () => {
    const real = await apple("a1");
    await name(real, "ali");
    const me = await google("g1");
    const res = await linkApple(me.accessToken, "a1");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { switched: boolean; accessToken: string; refreshToken: string; user: { id: string; username: string; providers: string[] } };
    expect(body).toMatchObject({ linked: true, switched: true });
    expect(body.user).toMatchObject({ id: real.user.id, username: "ali", providers: ["apple", "google"] });
    expect(await userCount()).toBe(1);
    expect((await h.request("/v1/me", { token: body.accessToken })).status).toBe(200);
    expect((await h.request("/v1/auth/refresh", { method: "POST", json: { refreshToken: body.refreshToken } })).status).toBe(200);
    expect((await h.request("/v1/me", { token: me.accessToken })).status).toBe(401); // my old session ended
    expect(await h.db.select().from(sessions).where(eq(sessions.userId, me.user.id))).toHaveLength(0);
  });

  it("both have usernames: 409 identity_in_use with the other username, nothing merged", async () => {
    const real = await apple("a1");
    await name(real, "ali");
    const me = await google("g1");
    await name(me, "sara");
    const res = await linkApple(me.accessToken, "a1");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "identity_in_use", username: "ali" });
    expect(await userCount()).toBe(2);
    expect(await list(me.accessToken)).toHaveLength(1);
  });

  it("an empty-looking account that holds scores is not merged: 409 identity_in_use", async () => {
    const other = await apple("a1");
    await h.db.insert(scoreEvents).values({ id: crypto.randomUUID(), userId: other.user.id, game: "jigsaw", points: 5, playedAt: new Date(), week: "2026-W23" });
    const me = await google("g1");
    await name(me, "sara");
    const res = await linkApple(me.accessToken, "a1");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "identity_in_use", username: null });
  });

  it("I already have that provider with another subject: 409 provider_taken, nothing changes", async () => {
    const me = await google("g1");
    const res = await linkGoogle(me.accessToken, "g2");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "provider_taken" });
    expect(await list(me.accessToken)).toHaveLength(1);
    expect(await h.db.select().from(identities).where(eq(identities.subject, "g2"))).toHaveLength(0);
  });

  it("two parallel links of one provider with different ids leave one", async () => {
    const me = await apple("a0");
    const [x, y] = await Promise.all([linkGoogle(me.accessToken, "g1"), linkGoogle(me.accessToken, "g2")]);
    expect([x.status, y.status].sort()).toEqual([200, 409]);
    expect((await list(me.accessToken)).map((i) => i.provider)).toEqual(["apple", "google"]);
  });

  it("two empty accounts linking each other's sign-ins at once none hangs or fails", async () => {
    const a = await apple("a1");
    const g = await google("g1");
    const res = await Promise.all([linkGoogle(a.accessToken, "g1"), linkApple(g.accessToken, "a1")]);
    expect(res.filter((r) => r.status === 200)).toHaveLength(1); // the other is 401 (merged away) or 409
    expect(await userCount()).toBe(1);
  });

  it("linking again replaces Apple's sealed token with the new one", async () => {
    const g = await google("g1");
    await linkApple(g.accessToken, "a1");
    h.fetchMock.mockResolvedValueOnce(Response.json({ refresh_token: "apple-refresh-1" }));
    expect((await linkApple(g.accessToken, "a1", {}, "code")).status).toBe(200);
    const [first] = await h.db.select().from(identities).where(eq(identities.subject, "a1"));
    expect(first!.appleRefreshToken).not.toBeNull();
    h.fetchMock.mockResolvedValueOnce(Response.json({ refresh_token: "apple-refresh-2" }));
    expect((await linkApple(g.accessToken, "a1", {}, "code")).status).toBe(200);
    const [second] = await h.db.select().from(identities).where(eq(identities.subject, "a1"));
    expect(second!.appleRefreshToken).not.toBeNull();
    expect(second!.appleRefreshToken).not.toBe(first!.appleRefreshToken);
  });

  it("a Google address that is not gmail or Workspace links when asked, and never auto-joins", async () => {
    const a = await apple("a1", { email: "x@example.org", email_verified: "true" });
    const odd = await google("g1", { email: "x@example.org", email_verified: true });
    expect(odd.user.id).not.toBe(a.user.id);
    const res = await linkGoogle(a.accessToken, "g2", { email: "y@example.org", email_verified: true });
    expect(res.status).toBe(200);
    expect((await list(a.accessToken)).map((i) => i.provider)).toEqual(["apple", "google"]);
  });

  it("rate limits link and unlink together: 10 an hour per user, then 429, and again after the hour", async () => {
    const me = await google("g1");
    for (let i = 0; i < 10; i++) expect((await h.request("/v1/me/identities/apple", { method: "DELETE", token: me.accessToken })).status).toBe(404);
    expect((await linkApple(me.accessToken, "a1")).status).toBe(429);
    expect((await h.request("/v1/me/identities/apple", { method: "DELETE", token: me.accessToken })).status).toBe(429);
    expect((await h.request("/v1/me/identities", { token: me.accessToken })).status).toBe(200); // the list is not limited
    h.clock.time = new Date(h.clock.time.getTime() + 3_600_001);
    const fresh = (await (await h.request("/v1/auth/refresh", { method: "POST", json: { refreshToken: me.refreshToken } })).json()) as Session;
    expect((await linkApple(fresh.accessToken, "a1")).status).toBe(200);
  });
});

describe("DELETE /v1/me/identities/{provider}", () => {
  it("two parallel unlinks never remove the last sign-in", async () => {
    const g = await google("g1");
    await linkApple(g.accessToken, "a1");
    const [x, y] = await Promise.all([
      h.request("/v1/me/identities/apple", { method: "DELETE", token: g.accessToken }),
      h.request("/v1/me/identities/google", { method: "DELETE", token: g.accessToken }),
    ]);
    expect([x.status, y.status].sort()).toEqual([204, 409]);
    expect(await list(g.accessToken)).toHaveLength(1);
  });

  it("refuses the only identity", async () => {
    const g = await google("g1");
    const res = await h.request("/v1/me/identities/google", { method: "DELETE", token: g.accessToken });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "last_identity" });
    expect(await list(g.accessToken)).toHaveLength(1);
  });

  it("404 for a provider that is not linked; guest 401; bad provider 400", async () => {
    const g = await google("g1");
    expect((await h.request("/v1/me/identities/apple", { method: "DELETE", token: g.accessToken })).status).toBe(404);
    expect((await h.request("/v1/me/identities/google", { method: "DELETE" })).status).toBe(401);
    expect((await h.request("/v1/me/identities/twitter", { method: "DELETE", token: g.accessToken })).status).toBe(400);
  });

  it("removes a Google one without calling Apple", async () => {
    const g = await google("g1");
    await linkApple(g.accessToken, "a1");
    h.fetchMock.mockClear();
    expect((await h.request("/v1/me/identities/google", { method: "DELETE", token: g.accessToken })).status).toBe(204);
    expect(h.fetchMock).not.toHaveBeenCalled();
    expect((await list(g.accessToken)).map((i) => i.provider)).toEqual(["apple"]);
  });

  it("revokes Apple with the stored token, then removes it", async () => {
    const g = await google("g1");
    h.fetchMock.mockResolvedValueOnce(Response.json({ refresh_token: "apple-refresh-1" }));
    await linkApple(g.accessToken, "a1", {}, "code");
    h.fetchMock.mockClear();
    h.fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
    expect((await h.request("/v1/me/identities/apple", { method: "DELETE", token: g.accessToken })).status).toBe(204);
    expect(h.fetchMock).toHaveBeenCalledTimes(1);
    expect(String(h.fetchMock.mock.calls[0]![0])).toContain("/auth/revoke");
    expect((h.fetchMock.mock.calls[0]![1]!.body as URLSearchParams).get("token")).toBe("apple-refresh-1");
    expect((await list(g.accessToken)).map((i) => i.provider)).toEqual(["google"]);
  });

  it("keeps the identity when Apple cannot be reached (502)", async () => {
    const g = await google("g1");
    h.fetchMock.mockResolvedValueOnce(Response.json({ refresh_token: "apple-refresh-1" }));
    await linkApple(g.accessToken, "a1", {}, "code");
    h.fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    const res = await h.request("/v1/me/identities/apple", { method: "DELETE", token: g.accessToken });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "apple_revoke_failed" });
    expect(await list(g.accessToken)).toHaveLength(2);
  });
});
