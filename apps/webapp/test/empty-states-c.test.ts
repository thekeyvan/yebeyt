import { describe, expect, it } from "vitest";
import { withEmptyBoard } from "../lib/emptyBoard";
import { FriendGames } from "../lib/play/friendGames";
import { fakeServer, ok } from "./friends";

// Round C of slice «feat/empty-states» (friends, messages, me): the boards' answers on the debug door, and the list of my games after a sign-out.

describe("the boards of friends and messages on the debug door", () => {
  const asked = async (board: string | undefined, url: string, method = "GET") => {
    const sent: string[] = [];
    const send = withEmptyBoard(async (input) => (sent.push(String(input)), Response.json({ usual: true })), () => board);
    const response = await send(url, { method });
    return { sent, status: response.status, body: (await response.json()) as Record<string, unknown> };
  };

  it("finds nobody, no requests, no friends and no chats", async () => {
    expect((await asked("EmptyPeopleNone", "/api/v1/users/search?q=nilou_r")).body).toEqual({ items: [] });
    expect((await asked("EmptyRequests", "/api/v1/me/friend-requests?direction=incoming")).body).toMatchObject({ items: [] });
    expect((await asked("EmptyFriends", "/api/v1/me/friends")).body).toMatchObject({ items: [] });
    expect((await asked("EmptyInbox", "/api/v1/conversations")).body).toMatchObject({ items: [] });
  });

  it("answers a chat and a shared divan with nothing in them, for their own boards", async () => {
    expect((await asked("EmptyChatNew", "/api/v1/conversations/c-sara.ghazal/messages")).body).toMatchObject({ items: [], nextBefore: null });
    expect((await asked("EmptyPickerSheet", "/api/v1/conversations/c-sara.ghazal/messages")).body).toMatchObject({ items: [] });
    expect((await asked("EmptySharedDivan", "/api/v1/shared-divans/d-sara.ghazal/items?by=all")).body).toMatchObject({ items: [], counts: { total: 0 } });
    expect((await asked("EmptyInbox", "/api/v1/conversations/c-sara.ghazal/messages")).sent).toHaveLength(1);
    expect((await asked("EmptySharedDivan", "/api/v1/conversations/c-sara.ghazal/messages")).sent).toHaveLength(1);
  });

  it("leaves other boards, other paths and writes to the door", async () => {
    expect((await asked("EmptyRequests", "/api/v1/me/friends")).sent).toHaveLength(1);
    expect((await asked("EmptyFriends", "/api/v1/me/friend-requests")).sent).toHaveLength(1);
    expect((await asked("EmptyChatNew", "/api/v1/conversations/c-sara.ghazal/messages", "POST")).sent).toHaveLength(1);
    expect((await asked("EmptySharedDivan", "/api/v1/shared-divans/d-sara.ghazal/items", "POST")).sent).toHaveLength(1);
    expect((await asked(undefined, "/api/v1/conversations")).sent).toHaveLength(1);
  });
});

describe("the list of my games after a sign-out", () => {
  it("is asked again: the next account must not see the first one's «no games» as its own", async () => {
    const games = new FriendGames({ api: fakeServer(() => ok({ items: [] })).api, me: () => "niloofar", now: () => 0 });
    await games.refreshMine();
    expect([games.mineAsked, games.mineLoaded]).toEqual([true, true]);
    games.reset();
    expect([games.mineAsked, games.mineLoaded]).toEqual([false, false]);
  });
});
