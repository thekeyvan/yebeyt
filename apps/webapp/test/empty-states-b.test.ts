import { describe, expect, it } from "vitest";
import { ApiError } from "../lib/account/api";
import { countdownText } from "../lib/games/countdown";
import { offlineGames } from "../lib/games/offlineGames";
import { GameStats } from "../lib/games/stats";
import { TehranDay } from "../lib/games/tehranDay";
import { withEmptyBoard } from "../lib/emptyBoard";
import { ChallengeAccept } from "../lib/play/challengeModels";
import { FriendGames } from "../lib/play/friendGames";
import { fakeServer, ok } from "./friends";
import { game, niloofar } from "./play";
import { memoryStorage } from "./storage";

// Round B of slice «feat/empty-states» (games): the clock to tomorrow's puzzle, what counts as a game going on, a challenge that is gone or offline, and the boards' answers.

describe("the clock to tomorrow's puzzle", () => {
  it("is hours, minutes and seconds in Persian digits", () => {
    expect(countdownText(7 * 3600 + 12 * 60 + 40)).toBe("۰۷:۱۲:۴۰");
    expect(countdownText(0)).toBe("۰۰:۰۰:۰۰");
    expect(countdownText(59.2)).toBe("۰۰:۰۱:۰۰"); // a started second counts
    expect(countdownText(86_399)).toBe("۲۳:۵۹:۵۹");
    expect(countdownText(-5)).toBe("۰۰:۰۰:۰۰");
  });

  it("runs to Tehran midnight", () => {
    const day = TehranDay.fromKey("2026-11-23")!;
    const now = day.start.getTime() + (16 * 3600 + 47 * 60 + 20) * 1000;
    const stats = new GameStats(memoryStorage(), () => new Date(now));
    expect(stats.today.equals(day)).toBe(true);
    expect(countdownText(stats.secondsUntilNextDay)).toBe("۰۷:۱۲:۴۰");
  });
});

describe("what a game that did not open offers", () => {
  it("is the other games that work without the internet", () => {
    expect(offlineGames("listen")).toEqual(["jigsaw", "poet", "misra"]);
    expect(offlineGames("jigsaw")).toEqual(["poet", "misra", "book"]);
    expect(offlineGames("match")).toHaveLength(3);
  });
});

describe("a game going on", () => {
  const rig = (items: unknown[]) => {
    const server = fakeServer(() => ok({ items }));
    return new FriendGames({ api: server.api, me: () => "niloofar", now: () => Date.parse("2026-11-24T10:00:00.000Z") });
  };
  const hasOpen = async (items: unknown[]) => {
    const games = rig(items);
    await games.refreshMine();
    return games.hasOpenGame;
  };

  it("is missing when none is left, or only ended ones", async () => {
    expect(await hasOpen([])).toBe(false);
    expect(await hasOpen([game({ status: "done", winner: niloofar.username, endReason: "finished", turn: null })])).toBe(false);
  });

  it("is there for an active game and one waiting for the other person", async () => {
    expect(await hasOpen([game()])).toBe(true);
    expect(await hasOpen([game({ status: "waiting", turn: null })])).toBe(true);
  });
});

describe("the list of my games", () => {
  it("says whether it was asked and answered, so the tab draws nothing before the answer", async () => {
    const down = new FriendGames({ api: fakeServer(() => "offline").api, me: () => "niloofar", now: () => 0 });
    expect([down.mineAsked, down.mineLoaded]).toEqual([false, false]);
    await down.refreshMine();
    expect([down.mineAsked, down.mineLoaded]).toEqual([true, false]);
    const empty = new FriendGames({ api: fakeServer(() => ok({ items: [] })).api, me: () => "niloofar", now: () => 0 });
    await empty.refreshMine();
    expect([empty.mineAsked, empty.mineLoaded, empty.hasOpenGame]).toEqual([true, true, false]);
  });
});

describe("a challenge that did not open", () => {
  const accept = async (error: unknown) => {
    const model = new ChallengeAccept("7KQ2", { challenge: async () => Promise.reject(error), postChallengeResult: async () => {} }, () => false);
    await model.load();
    return model;
  };

  const offline = (model: ChallengeAccept): boolean => {
    const phase = model.snapshot();
    return phase.kind === "failed" && phase.offline;
  };

  it("is gone for a refusal and offline for the connection or the server", async () => {
    const gone = await accept(new ApiError(404, "not_found"));
    expect([gone.isGone, offline(gone)]).toEqual([true, false]);
    const down = await accept(new ApiError(0));
    expect([down.isGone, offline(down)]).toEqual([false, true]);
    const busy = await accept(new ApiError(503));
    expect(offline(busy)).toBe(true);
    const limited = await accept(new ApiError(429, "rate_limited"));
    expect([limited.isGone, offline(limited)]).toEqual([false, false]);
  });
});

describe("the boards of the games on the debug door", () => {
  const asked = async (board: string | undefined, url: string, method = "GET") => {
    const sent: string[] = [];
    const send = withEmptyBoard(async (input) => (sent.push(String(input)), Response.json({ usual: true })), () => board);
    const response = await send(url, { method });
    return { sent, status: response.status, body: (await response.json()) as Record<string, unknown> };
  };

  it("answers an empty league, a friends' board with only me, and an empty global list", async () => {
    expect((await asked("EmptyBoardNoPoints", "/api/v1/leaderboard/league")).body).toMatchObject({ rows: [], tier: 0 });
    expect((await asked("EmptyBoardNoFriends", "/api/v1/leaderboard/friends")).body).toMatchObject({ rows: [{ isMe: true }] });
    expect((await asked("EmptyBoardNewWeek", "/api/v1/leaderboard/global?limit=50")).body).toMatchObject({ rows: [], me: null });
  });

  it("answers no friends, no games, and a challenge that is not there", async () => {
    expect((await asked("EmptyLobbyNoFriends", "/api/v1/me/friends")).body).toMatchObject({ items: [] });
    expect((await asked("EmptyGamesFriends", "/api/v1/me/games")).body).toEqual({ items: [] });
    const gone = await asked("EmptyChallengeGone", "/api/v1/challenges/7KQ2");
    expect([gone.status, gone.body]).toEqual([404, { error: "not_found" }]);
  });

  it("leaves everything else, and writes, to the door", async () => {
    expect((await asked("EmptyBoardNoPoints", "/api/v1/leaderboard/friends")).sent).toHaveLength(1);
    expect((await asked("EmptyBoardNewWeek", "/api/v1/leaderboard/global", "POST")).sent).toHaveLength(1);
    expect((await asked(undefined, "/api/v1/leaderboard/league")).sent).toHaveLength(1);
  });
});
