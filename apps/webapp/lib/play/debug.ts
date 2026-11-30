import { devPagesEnabled } from "../dev";

/** The header that asks the door's debug server to answer the games and challenges of a visitor with no session (`sessionStorage.beytPlayStub = "1"`, the phone's `-beytPlayStub 1`): only in a development build or one made with NEXT_PUBLIC_DEV_PAGES=1. */
export const playStubHeader = "x-beyt-play-stub";

export function playStubHeaders(): Record<string, string> {
  try {
    return devPagesEnabled() && sessionStorage.getItem("beytPlayStub") === "1" ? { [playStubHeader]: "1" } : {};
  } catch {
    return {};
  }
}

/** The header that tells the debug server a فال دونفره was opened by the page's fake socket (`gameId|username|path`, kept in `sessionStorage.beytFalOpened`): the server then has the game's ghazal and the `fal` message in that chat, as the real one writes them. */
export const falOpenedHeader = "x-beyt-fal-opened";

export function falOpenedHeaders(): Record<string, string> {
  try {
    const opened = devPagesEnabled() ? sessionStorage.getItem("beytFalOpened") : null;
    return opened ? { [falOpenedHeader]: opened } : {};
  } catch {
    return {};
  }
}
