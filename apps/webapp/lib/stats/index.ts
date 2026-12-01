import { devPagesEnabled } from "../dev";
import { StatsQueue, type StatsEvent, type StatsKind } from "./queue";
import { viewAt } from "./screens";

/** The one host that is counted. */
const host = "app.yebeyt.com";

/**
 * Whether counting happens here: only the production build, on the site's own host. Development, the end-to-end builds and localhost count nothing. A debug build may
 * be told to for a test: `sessionStorage.beytStats = "1"` (only where the debug pages are, `lib/dev.ts`).
 */
function active(): boolean {
  if (typeof window === "undefined") return false;
  if (process.env.NODE_ENV === "production" && location.hostname === host) return true;
  return devPagesEnabled() && sessionStorage.getItem("beytStats") === "1";
}

const device = (): "phone" | "tablet" | "desktop" => (innerWidth < 768 ? "phone" : innerWidth < 1024 ? "tablet" : "desktop");

/** The language of the page, as a short code the server accepts («fa»). */
const language = (): string => (/^[a-z]{2,3}$/i.test(document.documentElement.lang.slice(0, 3)) ? document.documentElement.lang.slice(0, 2).toLowerCase() : "fa");

let queue: StatsQueue | undefined;

/** The browser's counter: made on first use. Its calls go to the web app's own door, which passes them on without the session. */
export function statsQueue(): StatsQueue {
  return (queue ??= new StatsQueue({
    active,
    storage: localStorage,
    now: () => new Date(),
    makeId: () => crypto.randomUUID(),
    device,
    language,
    post: (body) => fetch("/api/v1/stats", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true, credentials: "omit" }),
    schedule: (run, ms) => {
      const timer = setTimeout(run, ms);
      return () => clearTimeout(timer);
    },
  }));
}

/** The page at `pathname` was opened. */
export const trackView = (pathname: string): void => {
  if (active()) statsQueue().add({ view: viewAt(pathname) });
};

/** One of the fixed events happened; `kind` is the game, for `game-finished` only. Does nothing where counting is off, and never throws. */
export function trackEvent(event: Exclude<StatsEvent, "game-finished">): void;
export function trackEvent(event: "game-finished", kind: StatsKind): void;
export function trackEvent(event: StatsEvent, kind?: StatsKind): void {
  try {
    if (!active()) return;
    statsQueue().add(event === "game-finished" ? { event, kind: kind! } : { event });
  } catch {
    // Counting never breaks the app.
  }
}
