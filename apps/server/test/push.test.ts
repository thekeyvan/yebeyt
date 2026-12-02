import { createPublicKey, createVerify } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { createJwtSource } from "../src/apns.js";
import { deviceTokens } from "../src/db/schema.js";
import { createPush, notices, payloadOf } from "../src/push.js";
import { makeHarness, testConfig, type Harness } from "./helpers.js";

let h: Harness;
type User = { token: string; id: string; username: string };

const TOKEN = "a".repeat(64);
const TOKEN2 = "b".repeat(64);

beforeEach(async () => {
  h = await makeHarness();
});

const register = (user: User, token = TOKEN, environment = "sandbox") => h.request("/v1/me/devices", { method: "PUT", token: user.token, json: { token, environment } });
const tokensOf = async () => (await h.db.select().from(deviceTokens)).map((r) => ({ token: r.token, userId: r.userId, environment: r.environment }));
/** Ali and Sara; only Sara's phone is registered. */
const twoPeople = async () => {
  const ali = await h.signUp("ali", { displayName: "علی" });
  const sara = await h.signUp("sara", { displayName: "سارا" });
  await register(sara);
  return { ali, sara };
};

describe("device tokens", () => {
  it("registers a token, moves it to the next account on the phone and unregisters it", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    expect((await register(ali)).status).toBe(204);
    expect((await register(ali, TOKEN.toUpperCase(), "production")).status).toBe(204);
    expect(await tokensOf()).toEqual([{ token: TOKEN, userId: ali.id, environment: "production" }]);
    expect((await register(sara)).status).toBe(204);
    expect(await tokensOf()).toEqual([{ token: TOKEN, userId: sara.id, environment: "sandbox" }]);
    // a token that is not mine is left alone
    expect((await h.request(`/v1/me/devices/${TOKEN}`, { method: "DELETE", token: ali.token })).status).toBe(204);
    expect(await tokensOf()).toHaveLength(1);
    expect((await h.request(`/v1/me/devices/${TOKEN}`, { method: "DELETE", token: sara.token })).status).toBe(204);
    expect(await tokensOf()).toEqual([]);
  });

  it("refuses bad bodies and a guest, and goes with the account", async () => {
    const ali = await h.signUp("ali");
    for (const json of [{ token: "nothex!", environment: "sandbox" }, { token: TOKEN, environment: "dev" }, { token: TOKEN }, { token: TOKEN, environment: "sandbox", extra: 1 }]) {
      expect((await h.request("/v1/me/devices", { method: "PUT", token: ali.token, json })).status).toBe(400);
    }
    expect((await h.request("/v1/me/devices", { method: "PUT", json: { token: TOKEN, environment: "sandbox" } })).status).toBe(401);
    await register(ali);
    expect((await h.request("/v1/me", { method: "DELETE", token: ali.token })).status).toBe(204);
    expect(await tokensOf()).toEqual([]);
  });
});

describe("pushes", () => {
  it("tells a person about a friend request and its acceptance, with the badge", async () => {
    const { ali, sara } = await twoPeople();
    await register(ali, TOKEN2, "production");
    await h.request("/v1/friend-requests/sara", { method: "POST", token: ali.token });
    await h.deps.push.settled();
    expect(h.pushed).toHaveLength(1);
    expect(h.pushed[0]).toMatchObject({
      token: TOKEN,
      environment: "sandbox",
      topic: "com.yebeyt.app",
      payload: { aps: { alert: { title: "یه بیت", body: "علی می‌خواد دوستت باشه" }, badge: 1 }, yb: { kind: "requests" } },
    });
    h.pushed.length = 0;
    await h.request("/v1/friend-requests/ali/accept", { method: "POST", token: sara.token });
    await h.deps.push.settled();
    expect(h.pushed).toHaveLength(1);
    expect(h.pushed[0]).toMatchObject({
      token: TOKEN2,
      environment: "production",
      payload: { aps: { alert: { body: "سارا دوستیتو قبول کرد" }, badge: 0 }, yb: { kind: "chat", username: "sara" } },
    });
  });

  it("pushes a message without its text, unless the chat is open", async () => {
    const { ali, sara } = await twoPeople();
    await h.befriend(ali, sara);
    h.pushed.length = 0;
    const chat = (await (await h.request("/v1/conversations", { method: "POST", token: ali.token, json: { username: "sara" } })).json()) as { id: string };
    const send = (json: object) => h.request(`/v1/conversations/${chat.id}/messages`, { method: "POST", token: ali.token, json });
    await send({ kind: "text", text: "راز بزرگ", clientId: crypto.randomUUID() });
    await send({ kind: "couplet", key: "/hafez/ghazal/sh3#0", clientId: crypto.randomUUID() });
    await h.deps.push.settled();
    expect(h.pushed.map((p) => p.payload)).toMatchObject([
      { aps: { alert: { title: "علی", body: "پیام تازه" }, badge: 1 }, yb: { kind: "chat", username: "ali" } },
      { aps: { alert: { title: "علی", body: "یه بیت فرستاد" }, badge: 2 }, yb: { kind: "chat", username: "ali" } },
    ]);
    expect(JSON.stringify(h.pushed)).not.toContain("راز بزرگ");

    h.pushed.length = 0;
    const open = () => {};
    h.deps.hub.add(sara.id, open);
    h.deps.hub.setOpenChat(open, chat.id);
    await send({ kind: "text", text: "دوباره", clientId: crypto.randomUUID() });
    await h.deps.push.settled();
    expect(h.pushed).toEqual([]);
    h.deps.hub.setOpenChat(open, null);
    await send({ kind: "text", text: "باز هم", clientId: crypto.randomUUID() });
    await h.deps.push.settled();
    expect(h.pushed).toHaveLength(1);
  });

  it("pushes an invitation with the game's name", async () => {
    const { ali, sara } = await twoPeople();
    await h.befriend(ali, sara);
    h.pushed.length = 0;
    const created = (await (await h.request("/v1/games", { method: "POST", token: ali.token, json: { kind: "mosh", turnSeconds: 120, invite: ["sara"] } })).json()) as { game: { id: string } };
    await h.deps.push.settled();
    expect(h.pushed[0]!.payload).toMatchObject({ aps: { alert: { body: "علی دعوتت کرد به مشاعره" } }, yb: { kind: "game", gameId: created.game.id, gameKind: "mosh", username: "ali" } });

    const fal = (await (await h.request("/v1/games", { method: "POST", token: ali.token, json: { kind: "fal", with: "sara" } })).json()) as { game: { id: string } };
    await h.deps.push.settled();
    expect(h.pushed[1]!.payload).toMatchObject({ aps: { alert: { body: "علی دعوتت کرد به فال دونفره" } }, yb: { kind: "game", gameId: fal.game.id, gameKind: "fal" } });
    expect(h.pushed).toHaveLength(2);
  });

  it("tells the other player it is their turn", async () => {
    const { ali, sara } = await twoPeople();
    await h.befriend(ali, sara);
    h.fetchMock.mockImplementation(async () => new Response(JSON.stringify({ Verses: [{ VOrder: 0, Position: "Right", Text: "سلام بر شما", CoupletIndex: 0 }, { VOrder: 1, Position: "Left", Text: "که آمدید از راه", CoupletIndex: 0 }] })));
    const created = (await (await h.request("/v1/games", { method: "POST", token: ali.token, json: { kind: "mosh", turnSeconds: 120 } })).json()) as { game: { id: string } };
    await h.request(`/v1/games/${created.game.id}/join`, { method: "POST", token: sara.token });
    h.pushed.length = 0;
    const moved = await h.request(`/v1/games/${created.game.id}/moves`, { method: "POST", token: ali.token, json: { key: "/t/p#0", m1: "سلام بر شما", m2: "که آمدید از راه" } });
    expect(moved.status).toBe(200);
    await h.deps.push.settled();
    expect(h.pushed.map((p) => p.payload)).toMatchObject([{ aps: { alert: { title: "نوبت توئه", body: "مشاعره با علی" } }, yb: { kind: "game", gameId: created.game.id, gameKind: "mosh" } }]);
  });

  it("takes dead tokens away, keeps the others, and sends nothing without the APNs key", async () => {
    const { ali } = await twoPeople();
    const ask = async () => {
      await h.request("/v1/friend-requests/sara", { method: "DELETE", token: ali.token });
      await h.request("/v1/friend-requests/sara", { method: "POST", token: ali.token });
      await h.deps.push.settled();
    };
    h.apns.status = 410;
    await ask();
    expect(await tokensOf()).toEqual([]);

    const sara = { token: "", id: (await h.db.query.users.findFirst({ where: (u, { eq: is }) => is(u.username, "sara") }))!.id };
    const put = async () => h.db.insert(deviceTokens).values({ userId: sara.id, token: TOKEN, environment: "sandbox" });
    await put();
    h.apns.status = 400;
    h.apns.reason = "BadDeviceToken";
    await ask();
    expect(await tokensOf()).toEqual([]);

    await put();
    h.apns.status = 500;
    h.apns.reason = "InternalServerError";
    await ask();
    expect(await tokensOf()).toHaveLength(1);
    expect(h.logs).toContain("push refused 500 InternalServerError");

    const sent: string[] = [];
    const off = createPush({ ...h.deps, config: { ...h.deps.config, apns: null } }, async (m) => (sent.push(m.token), { status: 200 }));
    off.notify(sara.id, notices.friendRequest("علی"));
    await off.settled();
    expect(sent).toEqual([]);
    const on = createPush(h.deps, async (m) => (sent.push(m.token), { status: 200 }));
    on.notify(sara.id, notices.friendRequest("علی"));
    await on.settled();
    expect(sent).toEqual([TOKEN]);
  });
});

describe("payloads", () => {
  it("builds the alert, the badge and the route", () => {
    expect(JSON.parse(payloadOf(notices.turn("علی", "g1", "mosh"), 3))).toEqual({
      aps: { alert: { title: "نوبت توئه", body: "مشاعره با علی" }, badge: 3, sound: "default" },
      yb: { kind: "game", gameId: "g1", gameKind: "mosh" },
    });
    expect(notices.message("علی", "ali", "text")).toMatchObject({ body: "پیام تازه", route: { kind: "chat", username: "ali" } });
  });
});

describe("provider token", () => {
  it("is an ES256 JWT with kid and team that the key verifies, cached for 50 minutes", async () => {
    const { key, keyId, teamId } = (await testConfig()).apns!;
    let now = new Date("2026-06-01T12:00:00Z");
    const jwt = createJwtSource({ key, keyId, teamId }, () => now);
    const token = jwt();
    const [head, claims, sig] = token.split(".") as [string, string, string];
    expect(JSON.parse(Buffer.from(head, "base64url").toString())).toEqual({ alg: "ES256", kid: keyId });
    expect(JSON.parse(Buffer.from(claims, "base64url").toString())).toEqual({ iss: teamId, iat: Math.floor(now.getTime() / 1000) });
    const ok = createVerify("SHA256").update(`${head}.${claims}`).verify({ key: createPublicKey(key), dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url"));
    expect(ok).toBe(true);
    now = new Date(now.getTime() + 49 * 60_000);
    expect(jwt()).toBe(token);
    now = new Date(now.getTime() + 2 * 60_000);
    expect(jwt()).not.toBe(token);
  });
});
