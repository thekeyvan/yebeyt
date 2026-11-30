import { describe, expect, it } from "vitest";
import { emptyBoard, withEmptyBoard } from "../lib/emptyBoard";
import { Library } from "../lib/library/library";
import type { LibraryFile } from "../lib/library/models";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Round A of slice «feat/empty-states»: the debug board hook (`sessionStorage.beytEmpty`) and the library's name suggestion.

const answers = (url: string) => new Response(JSON.stringify({ url }));
const asked = async (board: string | undefined, url: string) => {
  const sent: string[] = [];
  const send = withEmptyBoard(async (input) => {
    sent.push(String(input));
    return answers(String(input));
  }, () => board);
  try {
    const response = await send(url);
    return { sent, status: response.status, body: await response.json() };
  } catch {
    return { sent, failed: true };
  }
};

describe("the debug board hook", () => {
  it("reads the board from sessionStorage in a debug build", () => {
    expect(emptyBoard({ getItem: (key) => (key === "beytEmpty" ? "EmptyOffline" : null) })).toBe("EmptyOffline");
    expect(emptyBoard({ getItem: () => null })).toBeUndefined();
    expect(emptyBoard(undefined)).toBeUndefined();
  });

  it("EmptyOffline cannot reach the server's door, and leaves the rest alone", async () => {
    expect((await asked("EmptyOffline", "/api/v1/conversations")).failed).toBe(true);
    expect((await asked("EmptyOffline", "/auth/session")).sent).toEqual(["/auth/session"]);
  });

  it("EmptyHomeFriends finds a feed with one suggested item and nothing from friends, without asking the server", async () => {
    const feed = await asked("EmptyHomeFriends", "/api/v1/feed?limit=30");
    expect(feed.body).toMatchObject({ items: [{ type: "repost", user: { username: "kian_k" }, key: "/hafez/ghazal/sh3#0", suggested: true }], nextCursor: null });
    expect(feed.sent).toEqual([]);
    expect((await asked("EmptyHomeFriends", "/api/v1/me/friends")).sent).toEqual(["/api/v1/me/friends"]);
  });

  it("answers as usual with no board", async () => {
    expect((await asked(undefined, "/api/v1/feed")).sent).toEqual(["/api/v1/feed"]);
  });
});

describe("the library's «شاید منظورت … بود؟»", () => {
  const file = JSON.parse(readFileSync(resolve(__dirname, "../public/data/library.json"), "utf8")) as LibraryFile;
  const library = new Library(file);

  it("suggests a poet or a book for a slip, and nothing for what is far", () => {
    expect(library.suggestion("حافض")).toBe(library.poet("hafez")?.name);
    expect(library.suggestion("گلستون")).toBe(library.bookAt("/saadi/golestan")?.title);
    expect(library.suggestion("زززز")).toBeUndefined();
  });
});

describe("what counts as «اینترنت نیست»", () => {
  it("is the connection and the server, not an answer to the request", async () => {
    const { ApiError, isOffline } = await import("../lib/account/api");
    expect(isOffline(new ApiError(0))).toBe(true);
    expect(isOffline(new ApiError(500))).toBe(true);
    expect(isOffline(new ApiError(503, "busy"))).toBe(true);
    expect(isOffline(new ApiError(403, "forbidden"))).toBe(false);
    expect(isOffline(new ApiError(404, "not_found"))).toBe(false);
    expect(isOffline(new ApiError(429, "rate_limited"))).toBe(false);
    expect(isOffline(new Error("x"))).toBe(false);
  });

  it("is carried by the failed phase, and a refusal keeps its own line", async () => {
    const { ApiError } = await import("../lib/account/api");
    const { failedPhase } = await import("../lib/friends/failure");
    expect(failedPhase(new ApiError(0))).toEqual({ kind: "failed", message: new ApiError(0).persianMessage, offline: true });
    expect(failedPhase(new ApiError(403, "forbidden"), "فقط با دوستات می‌شه دیوان مشترک داشت")).toEqual({ kind: "failed", message: "فقط با دوستات می‌شه دیوان مشترک داشت", offline: false });
  });
});

describe("a poem that is not there", () => {
  it("is missing for a bad path or a 404, not for no internet or a busy server", async () => {
    const { PoetryError, isMissing } = await import("../lib/poetry/store");
    expect(isMissing(new PoetryError("notFound", "/hafez/nothing/sh9"))).toBe(true);
    expect(isMissing(new PoetryError("badStatus", "/hafez/ghete/sh1", 503))).toBe(false);
    expect(isMissing(new TypeError("Failed to fetch"))).toBe(false);
  });
});
