import { createPublicKey, createVerify } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import http2 from "node:http2";
import { createHttp2Transport, createJwtSource } from "../src/apns.js";
import { eq } from "drizzle-orm";
import { deviceTokens, sessions } from "../src/db/schema.js";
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
    off.from(ali.id, sara.id, (who) => notices.friendRequest(who.name));
    await off.settled();
    expect(sent).toEqual([]);
    const on = createPush(h.deps, async (m) => (sent.push(m.token), { status: 200 }));
    on.from(ali.id, sara.id, (who) => notices.friendRequest(who.name));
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

describe("signed-out phones", () => {
  const signUpWithRefresh = async (name: string) => {
    const session = await h.signIn(`g-${name}`);
    await h.request("/v1/me/username", { method: "PUT", token: session.accessToken, json: { username: name } });
    return { token: session.accessToken, refresh: session.refreshToken, id: session.user.id, username: name };
  };

  it("keeps the sign-in on the token and drops the phone when that sign-in ends", async () => {
    const ali = await signUpWithRefresh("ali");
    const other = await h.signIn("g-ali"); // a second sign-in of the same person, on another phone
    expect((await register(ali)).status).toBe(204);
    expect((await h.request("/v1/me/devices", { method: "PUT", token: other.accessToken, json: { token: TOKEN2, environment: "sandbox" } })).status).toBe(204);
    const rows = await h.db.select().from(deviceTokens);
    expect(rows.map((r) => r.familyId).every((f) => typeof f === "string")).toBe(true);
    expect(new Set(rows.map((r) => r.familyId)).size).toBe(2);
    await h.request("/v1/auth/logout", { method: "POST", json: { refreshToken: ali.refresh } });
    expect((await tokensOf()).map((t) => t.token)).toEqual([TOKEN2]);
  });

  it("keeps only the newest ten phones of a person", async () => {
    const ali = await h.signUp("ali");
    for (let i = 0; i < 12; i++) {
      h.clock.time = new Date(h.clock.time.getTime() + 1000);
      await register(ali, i.toString(16).padStart(64, "0"));
    }
    const kept = (await tokensOf()).map((t) => t.token).sort();
    expect(kept).toHaveLength(10);
    expect(kept[0]).toBe((2).toString(16).padStart(64, "0"));
  });
});

describe("games starting", () => {
  it("tells the maker whose move it is in a مشاعره, and that the friend came in a رودررو or a فال", async () => {
    const ali = await h.signUp("ali", { displayName: "علی" });
    const sara = await h.signUp("sara", { displayName: "سارا" });
    await register(ali);
    await h.befriend(ali, sara);
    await h.deps.push.settled();
    h.pushed.length = 0;
    const make = async (json: object) => ((await (await h.request("/v1/games", { method: "POST", token: ali.token, json })).json()) as { game: { id: string } }).game.id;
    const mosh = await make({ kind: "mosh", turnSeconds: 120 });
    const duel = await make({ kind: "duel" });
    const fal = await make({ kind: "fal" });
    for (const id of [mosh, duel, fal]) await h.request(`/v1/games/${id}/join`, { method: "POST", token: sara.token });
    await h.deps.push.settled();
    const byGame = Object.fromEntries(h.pushed.map((p) => [p.payload.yb.gameId as string, p.payload]));
    expect(byGame[mosh]).toMatchObject({ aps: { alert: { title: "نوبت توئه", body: "مشاعره با سارا" } }, yb: { kind: "game", gameKind: "mosh" } });
    expect(byGame[duel]).toMatchObject({ aps: { alert: { body: "سارا اومد؛ بزن بریم" } }, yb: { kind: "game", gameKind: "duel" } });
    expect(byGame[fal]).toMatchObject({ aps: { alert: { body: "سارا اومد؛ بزن بریم" } }, yb: { kind: "game", gameKind: "fal" } });
    expect(h.pushed).toHaveLength(3);
  });
});

describe("what APNs answers", () => {
  const rig = async (answer: (m: { environment: string; jwt: string }) => { status: number; reason?: string }) => {
    const { ali, sara } = await twoPeople();
    const calls: { environment: string; jwt: string }[] = [];
    const push = createPush(h.deps, async (m) => (calls.push({ environment: m.environment, jwt: m.jwt }), answer(m)));
    const send = async () => {
      push.from(ali.id, sara.id, (who) => notices.friendRequest(who.name));
      await push.settled();
    };
    return { send, calls };
  };

  it("tries the other host once for a BadDeviceToken and remembers the one that works", async () => {
    const { send, calls } = await rig((m) => (m.environment === "production" ? { status: 200 } : { status: 400, reason: "BadDeviceToken" }));
    await send();
    expect(calls.map((c) => c.environment)).toEqual(["sandbox", "production"]);
    expect((await tokensOf()).map((t) => t.environment)).toEqual(["production"]);
  });

  it("deletes a token that neither host knows", async () => {
    const { send, calls } = await rig(() => ({ status: 400, reason: "BadDeviceToken" }));
    await send();
    expect(calls).toHaveLength(2);
    expect(await tokensOf()).toEqual([]);
  });

  it("signs a new provider token after ExpiredProviderToken", async () => {
    let n = 0;
    const { send, calls } = await rig(() => (++n === 1 ? { status: 403, reason: "ExpiredProviderToken" } : { status: 200 }));
    await send();
    h.clock.time = new Date(h.clock.time.getTime() + 1000);
    await send();
    expect(calls[1]!.jwt).not.toBe(calls[0]!.jwt);
    expect(await tokensOf()).toHaveLength(1);
  });
});

describe("the HTTP/2 transport", () => {
  const serve = async (onStream: (stream: http2.ServerHttp2Stream, n: number) => void) => {
    const server = http2.createServer();
    const seen = { sessions: 0, streams: 0 };
    const sessionsOpen: http2.ServerHttp2Session[] = [];
    server.on("session", (session) => {
      seen.sessions++;
      sessionsOpen.push(session);
    });
    server.on("stream", (stream) => onStream(stream, ++seen.streams));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    return { seen, url, stop: () => (sessionsOpen.forEach((s) => s.destroy()), server.close()) };
  };
  const message = { token: TOKEN, environment: "sandbox" as const, topic: "t", jwt: "j", body: "{}" };
  const answer200 = (stream: http2.ServerHttp2Stream) => {
    stream.respond({ ":status": 200 });
    stream.end();
  };

  it("makes a new connection after a stream failed", async () => {
    const s = await serve((stream, n) => (n === 1 ? stream.close(http2.constants.NGHTTP2_CANCEL) : answer200(stream)));
    try {
      const transport = createHttp2Transport({ hosts: { sandbox: s.url, production: s.url }, timeoutMs: 500 });
      await expect(transport(message)).rejects.toThrow();
      expect((await transport(message)).status).toBe(200);
      expect(s.seen.sessions).toBe(2);
    } finally {
      s.stop();
    }
  });

  it("gives up on a request that is never answered and does not reuse its connection", async () => {
    const s = await serve((stream, n) => (n === 1 ? undefined : answer200(stream)));
    try {
      const transport = createHttp2Transport({ hosts: { sandbox: s.url, production: s.url }, timeoutMs: 200 });
      await expect(transport(message)).rejects.toThrow("timeout");
      expect((await transport(message)).status).toBe(200);
      expect(s.seen.sessions).toBe(2);
    } finally {
      s.stop();
    }
  });
});

describe("phones of a finished sign-in", () => {
  const ask = async (ali: User) => {
    await h.request("/v1/friend-requests/sara", { method: "DELETE", token: ali.token });
    await h.request("/v1/friend-requests/sara", { method: "POST", token: ali.token });
    await h.deps.push.settled();
  };

  it("gets nothing and is forgotten once its session is revoked, expired or gone", async () => {
    for (const end of ["revoked", "expired", "deleted"] as const) {
      const ali = await h.signUp(`a${end}`);
      const sara = await h.signUp(`s${end}`);
      await register(sara);
      const [row] = await h.db.select().from(deviceTokens).where(eq(deviceTokens.userId, sara.id));
      const family = row!.familyId!;
      if (end === "revoked") await h.db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.familyId, family));
      if (end === "expired") await h.db.update(sessions).set({ expiresAt: new Date("2020-01-01") }).where(eq(sessions.familyId, family));
      if (end === "deleted") await h.db.delete(sessions).where(eq(sessions.familyId, family));
      h.pushed.length = 0;
      await h.request(`/v1/friend-requests/s${end}`, { method: "POST", token: ali.token });
      await h.deps.push.settled();
      expect(h.pushed, end).toEqual([]);
      expect((await tokensOf()).filter((t) => t.userId === sara.id), end).toEqual([]);
      await h.db.delete(deviceTokens);
    }
  });

  it("keeps a phone that has no sign-in recorded", async () => {
    const { ali, sara } = await twoPeople();
    await h.db.update(deviceTokens).set({ familyId: null });
    h.pushed.length = 0;
    await ask(ali);
    expect(h.pushed).toHaveLength(1);
    expect(await tokensOf()).toHaveLength(1);
    expect(sara.id).toBeTruthy();
  });
});
