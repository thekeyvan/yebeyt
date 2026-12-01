import { describe, expect, it } from "vitest";
import { FalPairHold } from "../lib/fal/pairHold";
import { falPairURL, falResultURL, parseFalPair, parseFalResult } from "../lib/fal/routes";
import { FalFriendModel } from "../lib/fal/friendModel";
import { inboxPreview } from "../lib/messages/inbox";
import { decodeLive } from "../lib/messages/liveEvents";
import { countsAsUnread, known } from "../lib/messages/models";
import { isShown } from "../lib/messages/chat";
import { upstreamRoute } from "../lib/api/proxy";
import { FriendGames } from "../lib/play/friendGames";
import { falHoldFrame } from "../lib/play/liveGameEvents";
import { playCopy } from "../lib/play/copy";
import { fakeServer, ok, refuse } from "./friends";
import { message, row } from "./messages";
import { game, niloofar, sara } from "./play";

// The port of FalPairTests (Yebeyt/YebeytTests): the two rings, the games' side of the فال دونفره, the friends, and its messages.

const start = 1000;

describe("the two rings of the فال دونفره", () => {
  it("fill on their own fingers", () => {
    let pair = FalPairHold.idle;
    const pressed = pair.press(start);
    expect(pressed.send).toBe(true);
    pair = pressed.state.theirHold(true, start + 500).advance(start + 1000);
    expect(pair.mine.progress).toBeCloseTo(0.5);
    expect(pair.theirs.progress).toBeCloseTo(0.25);
    expect([pair.isActive, pair.fingerDown, pair.theirHolding]).toEqual([true, true, true]);
    pair = pair.advance(start + 2500);
    expect([pair.mine.progress, pair.theirs.progress, pair.isOpened]).toEqual([1, 1, false]); // full, and waiting for the server
  });

  it("tells the server once for each touch", () => {
    const first = FalPairHold.idle.press(start);
    expect(first.state.press(start + 100).send).toBe(false); // the same touch moving
    const lifted = first.state.release(start + 500);
    expect(lifted.send).toBe(true);
    expect(lifted.state.release(start + 600).send).toBe(false);
    expect(lifted.state.press(start + 1000).send).toBe(true);
  });

  it("drains mine when I let go, and a full one empties at once", () => {
    let pair = FalPairHold.idle.press(start).state.advance(start + 1000);
    pair = pair.release(start + 1000).state;
    expect(pair.mine.isActive).toBe(true);
    expect(pair.mine.progress).toBeGreaterThan(0.4);
    pair = pair.advance(start + 1000 + 350);
    expect([pair.mine.progress, pair.isActive]).toEqual([0, false]);
    pair = FalPairHold.idle.press(start + 5000).state.advance(start + 8000);
    expect(pair.mine.isDone).toBe(true);
    pair = pair.release(start + 8000).state;
    expect([pair.mine.progress, pair.mine.isDone]).toEqual([0, false]);
  });

  it("drain theirs when the other lets go", () => {
    let pair = FalPairHold.idle.theirHold(true, start).advance(start + 1000);
    pair = pair.theirHold(false, start + 1000);
    expect([pair.theirHolding, pair.theirs.isActive]).toEqual([false, true]);
    expect(pair.advance(start + 1350).theirs.progress).toBe(0);
  });

  it("reset: both are empty and a finger still down starts again", () => {
    let pair = FalPairHold.idle.press(start).state.theirHold(true, start).advance(start + 1500);
    pair = pair.theirHold(false, start + 1500).reset(start + 1500);
    expect([pair.theirs.progress, pair.theirHolding, pair.mine.progress, pair.fingerDown]).toEqual([0, false, 0, true]);
    expect(pair.advance(start + 2500).mine.progress).toBeCloseTo(0.5);
  });

  it("reset when I let go: their finger is still down, so their ring starts over", () => {
    let pair = FalPairHold.idle.press(start).state.theirHold(true, start).advance(start + 1000);
    pair = pair.release(start + 1000).state.reset(start + 1000);
    expect([pair.mine.progress, pair.fingerDown, pair.theirs.progress, pair.theirHolding]).toEqual([0, false, 0, true]);
    expect(pair.advance(start + 1500).theirs.progress).toBeCloseTo(0.25);
  });

  it("opens when the server says: full rings, the ghazal, told once, nothing more to hold", () => {
    let pair = FalPairHold.idle.press(start).state.theirHold(true, start).advance(start + 2000);
    pair = pair.open("/hafez/ghazal/sh255");
    expect([pair.isOpened, pair.path, pair.mine.progress, pair.theirs.progress, pair.pulse]).toEqual([true, "/hafez/ghazal/sh255", 1, 1, 3]);
    expect(pair.press(start + 3000).send).toBe(false);
    expect(pair.reset(start + 3000).mine.progress).toBe(1);
    expect(pair.open("/hafez/ghazal/sh1").path).toBe("/hafez/ghazal/sh255");
  });

  it("buzzes for a full ring only when the server opens", () => {
    let pair = FalPairHold.idle;
    expect(pair.pulse).toBe(0);
    pair = pair.press(start).state;
    expect(pair.pulse).toBe(1);
    pair = pair.advance(start + 1000);
    expect(pair.pulse).toBe(2);
    pair = pair.advance(start + 2500);
    expect([pair.mine.isDone, pair.pulse]).toEqual([true, 2]);
  });

  it("says what each finger is doing", () => {
    let pair = FalPairHold.idle;
    expect([pair.myLine("سارا"), pair.theirLine]).toEqual(["نگه دار…", "هنوز نگه نداشته"]);
    pair = pair.theirHold(true, start);
    expect(pair.theirLine).toBe("نگه داشته، منتظر توئه");
    pair = pair.press(start).state;
    expect([pair.myLine("سارا"), pair.theirLine]).toEqual(["نگه داشتی", "نگه داشته"]);
    expect(pair.theirHold(false, start).myLine("سارا")).toBe("نگه داشتی، منتظر سارا");
  });
});

const clock = Date.parse("2026-11-24T10:00:00.000Z");
const falGame = (extra = {}) => game({ id: "f1", kind: "fal", turnSeconds: 2, turn: null, players: [sara, niloofar], ...extra });

function rig(handler: Parameters<typeof fakeServer>[0] = () => ok(falGame())) {
  const server = fakeServer(handler);
  let now = clock;
  const games = new FriendGames({ api: server.api, me: () => "niloofar", now: () => now });
  return { games, server, later: (ms: number) => (now += ms) };
}

describe("the games of this browser, for the فال دونفره", () => {
  it("makes it with the friend's username, and for a link with none; it is not a game of the بازی tab", async () => {
    const { games, server } = rig((request) => (request.method === "POST" ? ok({ game: falGame({ status: "waiting" }), invited: ["sara.ghazal"], skipped: [] }) : ok({})));
    const made = await games.createFal("sara.ghazal");
    expect([made.kind, made.status]).toEqual(["fal", "waiting"]);
    expect(server.requests[0]).toMatchObject({ method: "POST", path: "/v1/games", json: { kind: "fal", with: "sara.ghazal" } });
    expect(server.requests[0]?.json).not.toHaveProperty("invite");
    expect([games.mine.length, games.hasOpenGame]).toEqual([0, false]);
    await games.createFal();
    expect(server.requests[1]?.json).toEqual({ kind: "fal" });
  });

  it("moves the rings with the events, and does not take my own finger told back", async () => {
    const { games, later } = rig();
    await games.load("f1");
    games.handle({ type: "fal.hold", gameId: "f1", username: "sara.ghazal", holding: true });
    expect(games.fal("f1").theirHolding).toBe(true);
    games.handle({ type: "fal.hold", gameId: "f1", username: "niloofar", holding: true });
    expect(games.fal("f1").fingerDown).toBe(false);
    later(1000);
    games.advanceFal("f1");
    expect(games.fal("f1").theirs.progress).toBeCloseTo(0.5);
    games.handle({ type: "fal.reset", gameId: "f1" });
    expect([games.fal("f1").theirs.progress, games.fal("f1").theirHolding]).toEqual([0, true]);
  });

  it("opens on fal.opened, and the game keeps its ghazal", async () => {
    const { games } = rig();
    await games.load("f1");
    games.handle({ type: "fal.opened", gameId: "f1", path: "/hafez/ghazal/sh255" });
    expect(games.fal("f1").path).toBe("/hafez/ghazal/sh255");
    expect([games.game("f1")?.falPath, games.game("f1")?.status]).toEqual(["/hafez/ghazal/sh255", "done"]);
  });

  it("opens the rings of a game read after it opened", async () => {
    const { games } = rig(() => ok(falGame({ status: "done", falPath: "/hafez/ghazal/sh7" })));
    await games.load("f1");
    expect(games.fal("f1").path).toBe("/hafez/ghazal/sh7");
  });

  it("sends my finger as fal.hold frames, once for each touch", async () => {
    const { games } = rig();
    const sent: string[] = [];
    games.sendLive = (text) => (sent.push(text), true);
    await games.load("f1");
    games.holdFal("f1", true);
    games.holdFal("f1", true);
    expect(games.fal("f1").fingerDown).toBe(true);
    games.holdFal("f1", false);
    expect(games.fal("f1").fingerDown).toBe(false);
    expect(sent).toEqual([falHoldFrame("f1", true), falHoldFrame("f1", false)]);
    expect(JSON.parse(sent[0]!)).toEqual({ type: "fal.hold", gameId: "f1", holding: true });
  });

  it("takes back a press that could not be sent, and says so", async () => {
    const { games } = rig();
    const toasts: string[] = [];
    games.toast = (line) => toasts.push(line);
    games.sendLive = () => false; // the socket is not open
    await games.load("f1");
    games.holdFal("f1", true);
    expect([games.fal("f1").fingerDown, games.fal("f1").mine.progress]).toEqual([false, 0]);
    expect(toasts).toEqual([playCopy.holdNotSent]);
  });

  it("clears both rings and both fingers after a reconnect, and the next press is not ignored", async () => {
    const { games, later } = rig();
    games.sendLive = () => true;
    await games.load("f1");
    games.holdFal("f1", true);
    games.handle({ type: "fal.hold", gameId: "f1", username: "sara.ghazal", holding: true });
    later(1000);
    games.advanceFal("f1");
    await games.reconnected();
    const state = games.fal("f1");
    expect([state.fingerDown, state.theirHolding, state.mine.progress, state.theirs.progress]).toEqual([false, false, 0, 0]);
    games.holdFal("f1", true);
    expect(games.fal("f1").fingerDown).toBe(true);
  });

  it("leaves an opened fal alone on a reconnect", async () => {
    const { games } = rig(() => ok(falGame({ status: "done", falPath: "/hafez/ghazal/sh7" })));
    await games.load("f1");
    await games.reconnected();
    expect(games.fal("f1").path).toBe("/hafez/ghazal/sh7");
  });

  it("lifts my finger when the page is hidden and tells the server once", async () => {
    const { games } = rig();
    const sent: string[] = [];
    games.sendLive = (text) => (sent.push(text), true);
    await games.load("f1");
    games.holdFal("f1", true);
    games.letGoFals();
    expect(games.fal("f1").fingerDown).toBe(false);
    expect(sent.at(-1)).toBe(falHoldFrame("f1", false));
    const count = sent.length;
    games.letGoFals();
    expect(sent.length).toBe(count);
  });

  it("says why a game with someone who is not a friend is refused", async () => {
    const { games } = rig(() => refuse(403, "not_friends"));
    const error = await games.createFal("sara.ghazal").catch((reason: unknown) => reason);
    expect(playCopy.gameError(error)).toBe("فقط با دوستات می‌شه فال گرفت");
  });
});

describe("the friends of FalFriend", () => {
  const person = (username: string, name: string, canPlay = true) => ({ username, displayName: name, avatar: null, canPlay });
  const friends = (...people: ReturnType<typeof person>[]) => new FalFriendModel(fakeServer(() => ok({ items: people, nextCursor: null })).api);

  it("offers only friends who can play", async () => {
    const model = friends(person("yebeyt", "یه بیت", false), person("sara.ghazal", "سارا"), person("kian_k", "کیان"));
    await model.load();
    expect([model.snapshot().phase, model.snapshot().people.map((one) => one.username)]).toEqual(["loaded", ["sara.ghazal", "kian_k"]]);
  });

  it("filters by name and username, and one is chosen at a time", async () => {
    const model = friends(person("sara.ghazal", "سارا"), person("kian_k", "کیان"));
    await model.load();
    model.setQuery("کیا");
    expect(model.visible.map((one) => one.username)).toEqual(["kian_k"]);
    model.setQuery("sara");
    expect(model.visible.map((one) => one.username)).toEqual(["sara.ghazal"]);
    model.setQuery("");
    model.toggle("kian_k");
    expect(model.chosen?.username).toBe("kian_k");
    model.toggle("sara.ghazal");
    expect(model.chosen?.username).toBe("sara.ghazal");
    model.toggle("sara.ghazal");
    expect(model.chosen).toBeUndefined();
  });

  it("says when the list did not come", async () => {
    const model = new FalFriendModel(fakeServer(() => refuse(500, "internal_error")).api);
    await model.load();
    expect(model.snapshot().phase).toBe("failed");
  });
});

describe("the فال دونفره in the messages", () => {
  const result = message("m1", { kind: "fal", payload: { event: "fal", gameId: "g1", path: "/hafez/ghazal/sh255" } });
  const invite = message("m2", { kind: "fal", payload: { event: "fal_invite", gameId: "g1", code: "F4L1" } });

  it("is never unread, not even the invitation the other person sent", () => {
    expect([countsAsUnread(result), countsAsUnread(invite), countsAsUnread(message("m3"))]).toEqual([false, false, true]);
  });

  it("shows only its two events in a chat, and keeps the kind", () => {
    expect([isShown(result), isShown(invite), isShown(message("m4", { kind: "fal", payload: { event: "fal_new" } }))]).toEqual([true, true, false]);
    expect(known(result).kind).toBe("fal");
  });

  it("has a line in the inbox for each", () => {
    const line = (event: string | null, fromMe = false) => inboxPreview(row("c1", "sara", "سارا", null, { kind: "fal", event, fromMe }).last);
    expect([line("fal"), line("fal_invite"), line("fal_invite", true), line("fal_new")]).toEqual(["فال دونفره", "دعوتت کرد به فال دونفره", "تو: به فال دونفره دعوتش کردی", ""]);
  });

  it("reads the live frames", () => {
    expect(decodeLive('{"type":"fal.hold","gameId":"g1","user":"sara.ghazal","holding":true,"since":"2026-11-24T09:40:00.000Z"}')).toEqual({ type: "fal.hold", gameId: "g1", username: "sara.ghazal", holding: true });
    expect(decodeLive('{"type":"fal.reset","gameId":"g1"}')).toEqual({ type: "fal.reset", gameId: "g1" });
    expect(decodeLive('{"type":"fal.opened","gameId":"g1","path":"/hafez/ghazal/sh255"}')).toEqual({ type: "fal.opened", gameId: "g1", path: "/hafez/ghazal/sh255" });
    expect(decodeLive('{"type":"fal.opened","gameId":"g1"}')).toEqual({ type: "other", name: "fal.opened" });
  });
});

describe("the addresses of the فال دونفره", () => {
  it("round-trip, and anything odd is left out", () => {
    expect(falPairURL()).toBe("/fal/pair");
    expect(parseFalPair({ game: "fal1", with: "sara.ghazal" })).toEqual({ gameId: "fal1", friend: "sara.ghazal" });
    expect(parseFalPair({ game: "a b", with: "1x" })).toEqual({});
    expect(falPairURL({ gameId: "fal1", friend: "sara.ghazal" })).toBe("/fal/pair?game=fal1&with=sara.ghazal");
    expect(parseFalResult({ path: "/hafez/ghazal/sh255", day: "2026-11-23" })).toEqual({ path: "/hafez/ghazal/sh255", date: "2026-11-23" });
    expect(parseFalResult({ path: "/saadi/x" })).toBeUndefined();
    expect(parseFalResult({ path: "/hafez/ghazal/sh255", day: "soon" })).toEqual({ path: "/hafez/ghazal/sh255" });
    expect(falResultURL("/hafez/ghazal/sh255", "2026-11-23")).toBe("/fal/result?path=%2Fhafez%2Fghazal%2Fsh255&day=2026-11-23");
  });
});

describe("what the /api door lets through for the فال دونفره", () => {
  const route = (method: string, path: string) => upstreamRoute(method, path.split("/").filter(Boolean), new URLSearchParams());
  const id = "6f1c2b9e-3a4d-4e8b-9c1d-0a2b3c4d5e6f";

  it("already lets the game's paths through: making it, reading it, joining it", () => {
    expect(route("POST", "v1/games")).toEqual({ path: "/v1/games", auth: true });
    expect(route("GET", `v1/games/${id}`)).toEqual({ path: `/v1/games/${id}`, auth: true });
    expect(route("POST", `v1/games/${id}/join`)).toEqual({ path: `/v1/games/${id}/join`, auth: true });
  });
});
