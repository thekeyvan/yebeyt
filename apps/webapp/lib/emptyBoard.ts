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

/** The door's client with the debug board's condition on it: `EmptyOffline` cannot reach the server, `EmptyHomeFriends` finds an empty feed. */
export function withEmptyBoard(send: Fetch, board: () => string | undefined = emptyBoard): Fetch {
  return async (input, init) => {
    const url = asUrl(input);
    const name = board();
    if (name === "EmptyOffline" && url.startsWith("/api/v1/")) throw new TypeError("Failed to fetch");
    if (name === "EmptyHomeFriends" && url.startsWith("/api/v1/feed")) return Response.json({ items: [], nextCursor: null });
    return send(input, init);
  };
}
