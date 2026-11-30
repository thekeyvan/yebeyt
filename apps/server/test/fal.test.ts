import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import { games, messages } from "../src/db/schema.js";
import { createFals, FAL_GHAZALS } from "../src/fal.js";
import { sweepGames } from "../src/games.js";
import { startServer, type RunningServer } from "../src/server.js";
import { makeHarness, type Harness } from "./helpers.js";

let h: Harness;
let server: RunningServer;
const sockets: WebSocket[] = [];
let picks: string[];

type User = { token: string; id: string; username: string };
type Event = { type: string; [key: string]: unknown };

beforeEach(async () => {
  h = await makeHarness();
  picks = [FAL_GHAZALS[7]!];
  h.deps.fals = createFals(h.deps, { pick: () => picks.shift() ?? FAL_GHAZALS[0]! });
  server = await startServer(h.deps, 0, { authTimeoutMs: 5000, heartbeatMs: 60_000 });
});
afterEach(async () => {
  vi.useRealTimers();
  for (const ws of sockets.splice(0)) ws.terminate();
  await server.close();
});

const settle = async (turns = 300) => {
  for (let i = 0; i < turns; i++) await new Promise((resolve) => setImmediate(resolve));
};
const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

async function live(user: User) {
  const ws = new WebSocket(`ws://127.0.0.1:${server.port}/v1/live`);
  sockets.push(ws);
  const queue: Event[] = [];
  const waiting: ((e: Event) => void)[] = [];
  ws.on("message", (data) => {
    const event = JSON.parse(data.toString()) as Event;
    const next = waiting.shift();
    if (next) next(event);
    else queue.push(event);
  });
  await new Promise<void>((resolve, reject) => {
    ws.on("open", resolve);
    ws.on("error", reject);
  });
  const client = {
    ws,
    async expect(type: string) {
      const event = await (queue.length ? Promise.resolve(queue.shift()!) : new Promise<Event>((resolve) => waiting.push(resolve)));
      expect(event.type).toBe(type);
      return event;
    },
    /** What has arrived by now (presence left out), emptied. */
    async drain() {
      await settle();
      return queue.splice(0).filter((e) => e.type !== "presence");
    },
    /** Nothing arrives (after giving what is on its way a moment to come). */
    async idle() {
      await settle();
      expect(queue).toEqual([]);
    },
    send: (value: unknown) => ws.send(JSON.stringify(value)),
  };
  client.send({ type: "auth", token: user.token });
  await client.expect("ready");
  return client;
}
type Client = Awaited<ReturnType<typeof live>>;

const post = (user: User | undefined, path: string, json?: unknown) => h.request(path, { method: "POST", token: user?.token, json });
const get = (user: User, path: string) => h.request(path, { token: user.token });
/** The fal results in the chats (not the invitations). */
const results = async () => (await h.db.select().from(messages)).filter((m) => m.kind === "fal" && (m.payload as { event: string }).event === "fal");
/** Sends the message and lets the server take it in before time moves. */
const hold = async (c: Client, gameId: string, holding: boolean) => {
  c.send({ type: "fal.hold", gameId, holding });
  await settle(60);
};

/** An active fal game of two friends, both online. Timers are faked from here on. */
async function pair(first = "ali", second = "sara") {
  const ali = await h.signUp(first);
  const sara = await h.signUp(second);
  await h.befriend(ali, sara);
  const a = await live(ali);
  const s = await live(sara);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const created = await post(ali, "/v1/games", { kind: "fal", with: second });
  expect(created.status).toBe(201);
  const { game } = (await created.json()) as { game: { id: string } };
  await a.expect("message");
  await s.expect("message");
  expect((await post(sara, `/v1/games/${game.id}/join`)).status).toBe(200);
  await a.expect("game.started");
  await s.expect("game.started");
  return { ali, sara, a, s, id: game.id };
}

describe("starting a fal game", () => {
  it("is for a friend, who gets the invitation in the chat, and takes the fixed 2 seconds", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await h.befriend(ali, sara);
    const res = await post(ali, "/v1/games", { kind: "fal", with: "sara" });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { game: { kind: string; turnSeconds: number; status: string; falPath: null; code: string }; invited: string[]; skipped: unknown[] };
    expect(body.game).toMatchObject({ kind: "fal", turnSeconds: 2, status: "waiting", falPath: null });
    expect(body.invited).toEqual(["sara"]);
    expect(body.skipped).toEqual([]);
    const [invite] = await h.db.select().from(messages);
    expect(invite).toMatchObject({ kind: "fal", payload: { event: "fal_invite", code: body.game.code } });
    expect(await h.db.select().from(messages).where(eq(messages.kind, "game"))).toEqual([]);
  });

  it("still invites to mosh and duel with a game card", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await h.befriend(ali, sara);
    await post(ali, "/v1/games", { kind: "mosh", turnSeconds: 30, invite: ["sara"] });
    await post(ali, "/v1/games", { kind: "duel", invite: ["sara"] });
    const rows = await h.db.select().from(messages);
    expect(rows.map((m) => [m.kind, m.payload!.event, m.payload!.kind]).sort()).toEqual([
      ["game", "game_invite", "duel"],
      ["game", "game_invite", "mosh"],
    ]);
  });

  it("counts a mosh invitation as unread but not a fal invitation or result", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await h.befriend(ali, sara);
    const unread = async () => ((await (await get(sara, "/v1/me/unread")).json()) as { total: number }).total;
    await post(ali, "/v1/games", { kind: "fal", with: "sara" });
    expect(await unread()).toBe(0);
    const list = (await (await get(sara, "/v1/conversations")).json()) as { items: { unread: number; last: { kind: string } }[] };
    expect(list.items[0]).toMatchObject({ unread: 0, last: { kind: "fal" } });
    await post(ali, "/v1/games", { kind: "mosh", turnSeconds: 30, invite: ["sara"] });
    expect(await unread()).toBe(1);
  });

  it("refuses a person who is not a friend, nobody, a blocked person and the house account", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    const res = await post(ali, "/v1/games", { kind: "fal", with: "sara" });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("not_friends");
    expect((await post(ali, "/v1/games", { kind: "fal", with: "nobody" })).status).toBe(404);
    expect((await post(ali, "/v1/games", { kind: "fal", with: "yebeyt" })).status).toBe(404);
    expect((await post(ali, "/v1/games", { kind: "fal", with: "ali" })).status).toBe(404);
    await h.befriend(ali, sara);
    await h.request("/v1/blocks/sara", { method: "PUT", token: ali.token });
    expect((await post(ali, "/v1/games", { kind: "fal", with: "sara" })).status).toBe(404);
    expect(await h.db.select().from(games)).toEqual([]);
  });

  it("refuses a guest", async () => {
    expect((await post(undefined, "/v1/games", { kind: "fal", with: "sara" })).status).toBe(401);
    const noName = await h.signIn("nameless");
    expect((await post({ token: noName.accessToken } as User, "/v1/games", { kind: "fal", with: "sara" })).status).toBe(403);
  });

  it("takes no turn time, no invite list, and `with` is for fal only", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await h.befriend(ali, sara);
    expect((await post(ali, "/v1/games", { kind: "fal", with: "sara", turnSeconds: 30 })).status).toBe(400);
    expect((await post(ali, "/v1/games", { kind: "fal", with: "sara", invite: ["sara"] })).status).toBe(400);
    expect((await post(ali, "/v1/games", { kind: "mosh", turnSeconds: 30, with: "sara" })).status).toBe(400);
    expect((await post(ali, "/v1/games", { kind: "fal", with: "sara", turnSeconds: 2 })).status).toBe(201);
  });

  it("makes a link game without `with`, which a person who is not a friend joins by code", async () => {
    const ali = await h.signUp("ali");
    const reza = await h.signUp("reza");
    const { game } = (await (await post(ali, "/v1/games", { kind: "fal" })).json()) as { game: { code: string } };
    const pub = await h.request(`/v1/public/games/${game.code}`);
    expect(((await pub.json()) as { kind: string }).kind).toBe("fal");
    const joined = await post(reza, `/v1/games/by-code/${game.code}/join`);
    expect(joined.status).toBe(200);
    expect(((await joined.json()) as { status: string }).status).toBe("active");
  });

  it("is left out of my games for older apps unless asked for, and cannot be given up", async () => {
    const { ali, id } = await pair();
    expect(((await (await get(ali, "/v1/me/games")).json()) as { items: unknown[] }).items).toEqual([]);
    const all = (await (await get(ali, "/v1/me/games?include=fal")).json()) as { items: { id: string }[] };
    expect(all.items.map((g) => g.id)).toEqual([id]);
    expect((await post(ali, `/v1/games/${id}/resign`)).status).toBe(400);
  });
});

describe("holding together", () => {
  it("opens one ghazal for both after both held 2 seconds, and writes it in their chat", async () => {
    const { ali, sara, a, s, id } = await pair();
    h.clock.time = new Date(h.clock.time.getTime() + 60_000); // the fal lands after the invitation
    await hold(a, id, true);
    expect(await s.expect("fal.hold")).toMatchObject({ gameId: id, user: "ali", holding: true });
    await advance(500);
    await hold(s, id, true);
    expect(await a.expect("fal.hold")).toMatchObject({ gameId: id, user: "sara", holding: true });
    await advance(1999);
    await a.idle();
    await advance(1);
    const path = FAL_GHAZALS[7]!;
    expect(await a.expect("message")).toMatchObject({ message: { kind: "fal", fromMe: false, payload: { event: "fal", gameId: id, path } } });
    expect(await a.expect("fal.opened")).toEqual({ type: "fal.opened", gameId: id, path });
    expect(await s.expect("message")).toMatchObject({ message: { kind: "fal", payload: { path } } });
    expect(await s.expect("fal.opened")).toEqual({ type: "fal.opened", gameId: id, path });

    const [row] = await results();
    expect(row).toMatchObject({ senderId: null, payload: { event: "fal", gameId: id, path } });
    const list = (await (await get(ali, `/v1/conversations/${row!.conversationId}/messages`)).json()) as { items: { kind: string; payload: { path: string } }[] };
    expect(list.items.find((m) => m.kind === "fal")?.payload.path).toBe(path);
    const view = (await (await get(sara, `/v1/games/${id}`)).json()) as { status: string; endReason: string; falPath: string };
    expect(view).toMatchObject({ status: "done", endReason: "finished", falPath: path });
    const inbox = (await (await get(sara, "/v1/conversations")).json()) as { items: { last: { kind: string; event: string } }[] };
    expect(inbox.items[0]!.last).toMatchObject({ kind: "fal", event: "fal" });
  });

  it("resets both when one lets go at 1.5 seconds, and opens nothing", async () => {
    const { a, s, id } = await pair();
    await hold(a, id, true);
    await hold(s, id, true);
    await advance(1500);
    await hold(a, id, false);
    await advance(5000);
    expect((await a.drain()).map((e) => e.type)).toEqual(["fal.hold", "fal.reset"]);
    expect((await s.drain()).map((e) => e.type)).toEqual(["fal.hold", "fal.hold", "fal.reset"]);
    expect(await results()).toEqual([]);
  });

  it("does not count holds one after the other", async () => {
    const { a, s, id } = await pair();
    await hold(a, id, true);
    await advance(1500);
    await hold(a, id, false);
    await advance(10);
    await hold(s, id, true);
    await advance(1900);
    await hold(s, id, false);
    await advance(5000);
    expect((await a.drain()).map((e) => [e.type, e.holding])).toEqual([["fal.hold", true], ["fal.hold", false]]);
    expect((await s.drain()).map((e) => e.type)).toEqual(["fal.hold", "fal.hold"]);
    expect(await results()).toEqual([]);
  });

  it("counts the 2 seconds again from when both hold again", async () => {
    const { a, s, id } = await pair();
    await hold(a, id, true);
    await hold(s, id, true);
    await advance(1000);
    await hold(a, id, false);
    await advance(500);
    await hold(a, id, true);
    await advance(1999);
    expect(await results()).toEqual([]);
    await advance(1);
    expect((await a.drain()).map((e) => e.type)).toEqual(["fal.hold", "fal.reset", "message", "fal.opened"]);
  });

  it("takes a player who disconnects while holding as letting go", async () => {
    const { a, s, id } = await pair();
    await hold(a, id, true);
    await hold(s, id, true);
    await advance(1000);
    a.ws.close();
    await settle();
    await advance(5000);
    expect((await s.drain()).map((e) => [e.type, e.holding])).toEqual([["fal.hold", true], ["fal.hold", false], ["fal.reset", undefined]]);
    expect(await results()).toEqual([]);
  });

  it("ignores holds after the game opened, from outsiders and for other games", async () => {
    const { a, s, id } = await pair();
    const rita = await live(await h.signUp("rita"));
    await hold(rita, id, true);
    await hold(a, id, true);
    await hold(s, id, true);
    await advance(2000);
    expect((await a.drain()).map((e) => e.type)).toEqual(["fal.hold", "message", "fal.opened"]);
    await s.drain();
    await hold(a, id, true);
    await hold(s, id, true);
    await hold(a, "00000000-0000-4000-8000-000000000000", true);
    await advance(5000);
    expect(await a.drain()).toEqual([]);
    expect(await s.drain()).toEqual([]);
    expect(await rita.drain()).toEqual([]);
    expect(await results()).toHaveLength(1);
  });

  it("ignores a hold before the second player joined", async () => {
    const ali = await h.signUp("ali");
    const a = await live(ali);
    const { game } = (await (await post(ali, "/v1/games", { kind: "fal" })).json()) as { game: { id: string } };
    await hold(a, game.id, true);
    await a.idle();
  });

  it("draws every game's ghazal from the list with the real random pick", async () => {
    h.deps.fals = createFals(h.deps);
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const { a, s, id } = await pair(`alice${i}`, `bruno${i}`);
      await hold(a, id, true);
      await hold(s, id, true);
      await advance(2000);
      const opened = (await a.drain()).find((e) => e.type === "fal.opened")!;
      expect(FAL_GHAZALS).toContain(opened.path);
      seen.add(opened.path as string);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("ignores a hold that arrives after the player's last socket closed", async () => {
    const { ali, a, s, id } = await pair();
    a.ws.close();
    await settle();
    await h.deps.fals.hold(ali.id, id, true);
    await advance(5000);
    expect((await s.drain()).map((e) => e.type)).toEqual([]);
  });

  it("ends an active game nobody opened after an hour", async () => {
    const { id } = await pair();
    h.clock.time = new Date(h.clock.time.getTime() + 3_600_001);
    expect(await sweepGames(h.deps)).toBe(1);
    const [row] = await h.db.select().from(games).where(eq(games.id, id));
    expect(row).toMatchObject({ status: "done", endReason: "expired", falPath: null });
  });
});

describe("the ghazal list", () => {
  it("is the 495 ghazals of Hafez's main section the phone's fal uses", () => {
    const source = JSON.parse(readFileSync(fileURLToPath(new URL("../../ios/Yebeyt/Resources/Data/fal.json", import.meta.url)), "utf8")) as Record<string, string>;
    expect(FAL_GHAZALS).toHaveLength(495);
    expect([...FAL_GHAZALS]).toEqual(Object.keys(source).sort());
    expect(FAL_GHAZALS.every((p) => p.startsWith("/hafez/ghazal/"))).toBe(true);
  });
});
