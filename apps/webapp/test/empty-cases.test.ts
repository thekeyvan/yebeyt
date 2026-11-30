import { describe, expect, it } from "vitest";
import { AccountModel } from "../lib/account/accountModel";
import { Session } from "../lib/account/session";
import { GameStats } from "../lib/games/stats";
import { FeedModel } from "../lib/friends/feed";
import { DivanModel } from "../lib/me/divanModel";
import { newPlayerSummary } from "../lib/me/newPlayer";
import { pickerState } from "../lib/messages/pickerState";
import { SharedDivanModel } from "../lib/messages/sharedDivan";
import { FriendGames, loadFailureOf } from "../lib/play/friendGames";
import { LobbyModel } from "../lib/play/lobbyModel";
import { ApiError } from "../lib/account/api";
import type { Poem } from "../lib/poetry/models";
import { settle } from "./account";
import { fakeServer, ok, refuse } from "./friends";
import { memoryStorage } from "./storage";

// The ports of EmptyCasesTests.swift (slice «fix/empty-cases»): what the models say when there is nothing, or it did not come.

describe("the divan with no internet (DivanModel)", () => {
  const poem: Poem = { id: 1, title: "غزل ۳", path: "/hafez/ghazal/sh3", couplets: [{ m1: "الف", m2: "ب" }] };
  const load = async (path: string) => {
    if (path === "/hafez/ghazal/sh3") return poem;
    throw new Error("offline");
  };

  it("keeps a couplet whose poem did not come as a placeholder with its poet, and skips a bad index", async () => {
    const { entries, missing } = await new DivanModel(load).loadAll([
      { key: "/hafez/ghazal/sh3#0", keptAt: 1 },
      { key: "/nobody/book/sh9#0", keptAt: 2 },
      { key: "/hafez/ghazal/sh3#99", keptAt: 3 },
    ]);
    expect(entries.map((entry) => entry.key)).toEqual(["/hafez/ghazal/sh3#0"]);
    expect(missing).toEqual([{ key: "/nobody/book/sh9#0", path: "/nobody/book/sh9", poetSlug: "nobody", keptAt: 2 }]);
  });

  it("`load` still answers only the entries", async () => {
    expect((await new DivanModel(load).load([{ key: "/nobody/book/sh9#0", keptAt: 2 }])).length).toBe(0);
  });
});

describe("the couplet picker's state", () => {
  const base = { searching: false, divanLoaded: true, divanCount: 0, searched: false, foundCount: 0, corpusFailed: false };
  it("says nothing while the divan loads, «خالیه» only after it loaded empty", () => {
    expect(pickerState({ ...base, divanLoaded: false })).toBe("loading");
    expect(pickerState(base)).toBe("divanEmpty");
    expect(pickerState({ ...base, divanCount: 3 })).toBe("results");
  });
  it("says «چیزی پیدا نشد» only after a search finished", () => {
    expect(pickerState({ ...base, searching: true, divanCount: 3 })).toBe("loading");
    expect(pickerState({ ...base, searching: true, searched: true })).toBe("notFound");
    expect(pickerState({ ...base, searching: true, searched: true, foundCount: 2 })).toBe("results");
    expect(pickerState({ ...base, searching: true, corpusFailed: true })).toBe("failed");
  });
});

describe("a game that could not be opened (FriendGames)", () => {
  const rig = (answer: Parameters<typeof fakeServer>[0]) => new FriendGames({ api: fakeServer(answer).api, me: () => "niloofar" });
  it("is gone when the server has no such game, and offline when it did not answer", async () => {
    const gone = rig(() => refuse(404, "not_found"));
    await gone.load("g9");
    expect(gone.loadFailure("g9")).toBe("gone");
    const offline = rig(() => "offline");
    await offline.load("g9");
    expect(offline.loadFailure("g9")).toBe("offline");
    expect(loadFailureOf(new ApiError(503, "busy"))).toBe("offline");
    expect(loadFailureOf(new ApiError(502))).toBe("offline");
    expect(loadFailureOf(new ApiError(404, "not_found"))).toBe("gone");
  });
});

describe("the lobby with no friends", () => {
  const model = async (answer: Parameters<typeof fakeServer>[0]) => {
    const lobby = new LobbyModel({}, fakeServer(answer).api);
    expect(lobby.friendsState).toBe("loading");
    await lobby.loadFriends();
    return lobby;
  };
  it("knows when the friends came empty, and when they did not come", async () => {
    const none = await model(() => ok({ items: [], nextCursor: null }));
    expect([none.friendsState, none.hasNoFriends]).toEqual(["loaded", true]);
    const failed = await model(() => "offline");
    expect([failed.friendsState, failed.hasNoFriends]).toEqual(["failed", false]);
    const some = await model(() => ok({ items: [{ username: "sara.ghazal", displayName: null, avatar: null, canPlay: true }], nextCursor: null }));
    expect(some.hasNoFriends).toBe(false);
  });
});

describe("a chip of the shared divan that shows nothing", () => {
  const sara = { id: "d1", other: { username: "sara", displayName: "سارا", avatar: null }, counts: { total: 4, mine: 4, theirs: 0 } };
  const answer = (total: number) => (request: { path: string; query: string }) =>
    request.path === "/v1/shared-divans" ? ok({ items: [sara], nextCursor: null }) : ok({ items: [], nextCursor: null, counts: { total, mine: 0, theirs: 0 } });

  it("has its own line when the divan holds couplets", async () => {
    const server = fakeServer(answer(4));
    const model = new SharedDivanModel("sara", server.api);
    await model.load();
    await model.select("them");
    expect(model.chipEmptyLine("سارا")).toBe("سارا هنوز بیتی نذاشته");
    await model.select("me");
    expect(model.chipEmptyLine("سارا")).toBe("هنوز بیتی نذاشتی");
    await model.select("poet:nobody");
    expect(model.chipEmptyLine("سارا")).toBe("از این شاعر بیتی نیست");
  });

  it("keeps the empty-divan line when the divan itself is empty", async () => {
    const model = new SharedDivanModel("sara", fakeServer(answer(0)).api);
    await model.load();
    await model.select("them");
    expect(model.chipEmptyLine("سارا")).toBeUndefined();
  });
});

describe("the home feed", () => {
  it("says whether it came, so an empty card is not a guess", async () => {
    const server = fakeServer(() => ok({ items: [], nextCursor: null }));
    const feed = new FeedModel({ isSignedIn: true }, server.api);
    expect([feed.snapshot().loaded, feed.snapshot().failed]).toEqual([false, false]);
    await feed.refresh();
    expect([feed.snapshot().loaded, feed.snapshot().failed]).toEqual([true, false]);
    server.respond(() => "offline");
    await feed.refresh();
    expect([feed.snapshot().loaded, feed.snapshot().failed]).toEqual([true, true]);
    const never = new FeedModel({ isSignedIn: true }, server.api);
    await never.refresh();
    expect([never.snapshot().loaded, never.snapshot().failed]).toEqual([false, true]);
  });
});

describe("a new player", () => {
  it("is told how far they are", () => {
    expect(newPlayerSummary(0, 0)).toBe("نوآموز · ۰ امتیاز · رشته ۰ روز");
  });
});

describe("a guest who says «بعداً» to the gate (AccountModel)", () => {
  const fixture = async () => {
    const session = new Session((async () => Response.json({ signedIn: false })) as unknown as typeof fetch);
    await session.restore();
    const account = new AccountModel(session, new GameStats(memoryStorage(), () => new Date("2026-11-23T10:00:00Z")), { apple: async () => { throw new Error("no"); } }, {} as never);
    return account;
  };

  it("is declined until the gate is asked again", async () => {
    const account = await fixture();
    expect(account.snapshot().declined).toBe(false);
    account.require("messages", () => {});
    await settle();
    expect(account.snapshot().declined).toBe(false);
    account.dismissPrompt();
    expect(account.snapshot().declined).toBe(true);
    account.require("leaderboard", () => {});
    await settle();
    expect(account.snapshot().declined).toBe(false);
  });
});
