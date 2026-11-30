import { devPagesEnabled } from "./dev";

type Fetch = typeof fetch;

/**
 * `sessionStorage.beytEmpty = "<BoardName>"` (the phone's `-beytEmpty`; a board of design/canvas/project/Empty*.dc.html) forces the condition of that empty screen: the page
 * is told by `startText`, and the server's answers by `withEmptyBoard`. Debug builds only (`devPagesEnabled`).
 */
export function emptyBoard(storage: Pick<Storage, "getItem"> | undefined = typeof sessionStorage === "undefined" ? undefined : sessionStorage): string | undefined {
  return devPagesEnabled() ? (storage?.getItem("beytEmpty") ?? undefined) : undefined;
}

/** What a search field starts with for `board` (`EmptyLibraryNone`: «شاملو»; `EmptySectionNone`: «کوسه»), else nothing. */
export const startText = (board: string, text: string): string => (emptyBoard() === board ? text : "");

const asUrl = (input: Parameters<Fetch>[0]): string => (typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url);

const week = "2026-W47";

/**
 * What the door answers for a board of rounds B and C instead of its usual answer (undefined: as usual): an empty league, a friends' board with only me, an empty global list, no friends, no games, and a challenge the server doesn't have, and for friends and messages nobody to find, no requests, no friends, no chats, a chat and a shared divan with nothing in them (the phone's `Debug/EmptyBoard.swift` `answer`).
 */
function boardAnswer(name: string | undefined, url: string): Response | undefined {
  const path = url.split("?")[0] ?? url;
  if ((name === "EmptyChatNew" || name === "EmptyPickerSheet") && /^\/api\/v1\/conversations\/[^/]+\/messages$/.test(path)) return Response.json({ items: [], nextBefore: null, otherReadMessageId: null });
  if (name === "EmptySharedDivan" && /^\/api\/v1\/shared-divans\/[^/]+\/items$/.test(path)) return Response.json({ items: [], nextCursor: null, counts: { total: 0, mine: 0, theirs: 0 } });
  switch (`${name} ${path}`) {
    case "EmptyBoardNoPoints /api/v1/leaderboard/league":
      return Response.json({ week, tier: 0, endsAt: "2026-12-05T20:30:00.000Z", rows: [], promoteCount: 5, demoteCount: 5 });
    case "EmptyBoardNoFriends /api/v1/leaderboard/friends":
      return Response.json({ week, rows: [{ rank: 1, username: "niloofar", displayName: null, avatar: null, points: 0, isMe: true, hidden: false }] });
    case "EmptyBoardNewWeek /api/v1/leaderboard/global":
      return Response.json({ week, rows: [], me: null, nextCursor: null });
    case "EmptyPeopleNone /api/v1/users/search":
      return Response.json({ items: [] });
    case "EmptyRequests /api/v1/me/friend-requests":
      return Response.json({ items: [], nextCursor: null });
    case "EmptyFriends /api/v1/me/friends":
    case "EmptyLobbyNoFriends /api/v1/me/friends":
      return Response.json({ items: [], nextCursor: null });
    case "EmptyGamesFriends /api/v1/me/games":
      return Response.json({ items: [] });
    case "EmptyInbox /api/v1/conversations":
      return Response.json({ items: [], nextCursor: null });
    case "EmptyChallengeGone /api/v1/challenges/7KQ2":
      return Response.json({ error: "not_found" }, { status: 404 });
    default:
      return undefined;
  }
}

/** A feed with nothing from friends or follows, and one item of a stranger added to fill it up (the phone's `suggestedFeed`). */
const suggestedFeed = () => ({ items: [{ type: "repost", user: { username: "kian_k", displayName: "کیان", avatar: null }, key: "/hafez/ghazal/sh3#0", at: new Date(Date.now() - 3_600_000).toISOString(), suggested: true }], nextCursor: null });

/** The door's client with the debug board's condition on it: `EmptyOffline` cannot reach the server, `EmptyHomeFriends` finds a feed with nothing from friends or follows and one item of a stranger added to fill it up (tagged «پیشنهاد»), and the boards of the games are answered as above. */
export function withEmptyBoard(send: Fetch, board: () => string | undefined = emptyBoard): Fetch {
  return async (input, init) => {
    const url = asUrl(input);
    const name = board();
    if (name === "EmptyOffline" && url.startsWith("/api/v1/")) throw new TypeError("Failed to fetch");
    if (name === "EmptyHomeFriends" && url.startsWith("/api/v1/feed")) return Response.json(suggestedFeed());
    if ((init?.method ?? "GET") === "GET") {
      const answer = boardAnswer(name, url);
      if (answer) return answer;
    }
    return send(input, init);
  };
}
