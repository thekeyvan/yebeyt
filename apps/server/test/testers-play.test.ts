import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import { createDuels } from "../src/duel.js";
import { games, messages } from "../src/db/schema.js";
import { createFals, FAL_GHAZALS } from "../src/fal.js";
import { makeQuestions, seededGenerator, type Question } from "../src/quiz.js";
import { startServer, type RunningServer } from "../src/server.js";
import { makeHarness, type Harness } from "./helpers.js";

/** The two testers of App Review play every game with a friend against each other through the real endpoints and the live socket. */
let h: Harness;
let server: RunningServer;
const sockets: WebSocket[] = [];
const SEED = 7n;
let questions: Question[];

type Tester = { token: string; id: string; username: string };
type Event = { type: string; [key: string]: unknown };

const POEMS: Record<string, [string, string][]> = {
  "/t/p": [
    ["امشب ای ماه", "که نور تو بود"], // starts ا (the seeded opening couplet ends ا), ends د
    ["دل من راه", "به سوی تو رفت"], // starts د
  ],
};
const verses = (couplets: [string, string][]) =>
  couplets.flatMap(([m1, m2], i) => [
    { VOrder: 2 * i, Position: "Right", Text: m1, CoupletIndex: i },
    { VOrder: 2 * i + 1, Position: "Left", Text: m2, CoupletIndex: i },
  ]);

beforeEach(async () => {
  h = await makeHarness();
  h.deps.config.reviewPassword = "tester-password-for-tests";
  h.deps.duels = createDuels(h.deps, { seed: () => SEED });
  h.deps.fals = createFals(h.deps, { pick: () => FAL_GHAZALS[7]! });
  h.fetchMock.mockImplementation(async (url) => {
    const poem = POEMS[/\/poets(\/.*)\.json$/.exec(String(url))?.[1] ?? ""];
    return poem ? new Response(JSON.stringify({ Verses: verses(poem) })) : new Response("", { status: 404 });
  });
  server = await startServer(h.deps, 0, { authTimeoutMs: 5000, heartbeatMs: 60_000 });
  questions = makeQuestions(h.deps.data, seededGenerator(SEED));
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

async function testerSignIn(username: string): Promise<Tester> {
  const res = await h.request("/v1/auth/review", { method: "POST", json: { username, password: "tester-password-for-tests" } });
  expect(res.status).toBe(200);
  const s = (await res.json()) as { accessToken: string; user: { id: string } };
  return { token: s.accessToken, id: s.user.id, username };
}

async function live(user: Tester) {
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
    /** The next event, which must be of this type (a friend coming online, `presence`, is skipped: the testers are friends). */
    async expect(type: string): Promise<Event> {
      const event = await (queue.length ? Promise.resolve(queue.shift()!) : new Promise<Event>((resolve) => waiting.push(resolve)));
      if (event.type === "presence" && type !== "presence") return this.expect(type);
      expect(event.type).toBe(type);
      return event;
    },
    send: (value: unknown) => ws.send(JSON.stringify(value)),
  };
  client.send({ type: "auth", token: user.token });
  await client.expect("ready");
  return client;
}

const post = (user: Tester, path: string, json?: unknown) => h.request(path, { method: "POST", token: user.token, json });
const get = (user: Tester, path: string) => h.request(path, { token: user.token });

describe("the testers play against each other", () => {
  it("a مشاعره: the seeded game is demo.apple's turn, and the two answer each other", async () => {
    const apple = await testerSignIn("demo.apple");
    const google = await testerSignIn("demo.google");
    const [seeded] = ((await (await get(apple, "/v1/me/games")).json()) as { items: { id: string }[] }).items;
    const move = (user: Tester, key: string) => {
      const [path, index] = key.split("#");
      const [m1, m2] = POEMS[path!]![Number(index)]!;
      return post(user, `/v1/games/${seeded!.id}/moves`, { key, m1, m2 });
    };
    expect((await move(google, "/t/p#0")).status).toBe(409); // not google's turn
    expect((await move(apple, "/t/p#0")).status).toBe(200);
    expect((await move(google, "/t/p#1")).status).toBe(200);
    const view = (await (await get(apple, `/v1/games/${seeded!.id}`)).json()) as { moves: unknown[]; turn: { username: string } };
    expect(view.moves).toHaveLength(3);
    expect(view.turn.username).toBe("demo.apple");
    // signing in again does not touch a game that has moves
    await testerSignIn("demo.apple");
    expect(await h.db.select().from(games).where(eq(games.id, seeded!.id))).toHaveLength(1);
    expect(((await (await get(apple, "/v1/me/games")).json()) as { items: unknown[] }).items).toHaveLength(1);
  });

  it("a رودررو: five rounds over two sockets to the end", async () => {
    const apple = await testerSignIn("demo.apple");
    const google = await testerSignIn("demo.google");
    const a = await live(apple);
    const g = await live(google);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const created = await post(apple, "/v1/games", { kind: "duel", invite: ["demo.google"] });
    expect(created.status).toBe(201);
    const { game, invited } = (await created.json()) as { game: { id: string }; invited: string[] };
    expect(invited).toEqual(["demo.google"]);
    await a.expect("message");
    await g.expect("message");
    expect((await post(google, `/v1/games/${game.id}/join`)).status).toBe(200);
    await a.expect("game.started");
    await g.expect("game.started");
    await advance(3000);
    for (let round = 1; round <= 5; round++) {
      for (const c of [a, g]) expect(await c.expect("duel.question")).toMatchObject({ round });
      a.send({ type: "duel.answer", gameId: game.id, round, option: questions[round - 1]!.correct });
      for (const c of [a, g]) expect(await c.expect("duel.round")).toMatchObject({ round, winner: "demo.apple" });
      await advance(2500);
    }
    for (const c of [a, g]) {
      await c.expect("message");
      expect(await c.expect("game.ended")).toMatchObject({ winner: "demo.apple", reason: "finished" });
    }
    expect((await h.db.select().from(games).where(eq(games.id, game.id)))[0]).toMatchObject({ status: "done", endReason: "finished" });
  });

  it("a فال دونفره: both hold, and one ghazal opens for both", async () => {
    const apple = await testerSignIn("demo.apple");
    const google = await testerSignIn("demo.google");
    const a = await live(apple);
    const g = await live(google);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const created = await post(apple, "/v1/games", { kind: "fal", with: "demo.google" });
    expect(created.status).toBe(201);
    const { game } = (await created.json()) as { game: { id: string } };
    await a.expect("message");
    await g.expect("message");
    expect((await post(google, `/v1/games/${game.id}/join`)).status).toBe(200);
    await a.expect("game.started");
    await g.expect("game.started");
    h.clock.time = new Date(h.clock.time.getTime() + 60_000);
    for (const c of [a, g]) {
      c.send({ type: "fal.hold", gameId: game.id, holding: true });
      await settle(60);
    }
    await advance(2000);
    const path = FAL_GHAZALS[7]!;
    for (const c of [a, g]) {
      await c.expect("fal.hold");
      expect(await c.expect("message")).toMatchObject({ message: { kind: "fal", payload: { event: "fal", gameId: game.id, path } } });
      expect(await c.expect("fal.opened")).toEqual({ type: "fal.opened", gameId: game.id, path });
    }
    const results = (await h.db.select().from(messages)).filter((m) => m.kind === "fal" && (m.payload as { event: string }).event === "fal");
    expect(results).toHaveLength(1);
  });
});
