/**
 * The one place that decides what leaves for Umami. Kept to a single file with no imports, no enums and no parameter properties: Next
 * compiles it for the sites (`transpilePackages`), and the server's Node runs it as it is by stripping the types.
 */

/** The page's address in the browser, where the hook runs (declared here so the file also compiles for the server, which has no DOM). */
declare const location: { href: string; origin: string };

/** The only fields of an Umami payload that ever go on: where, which page, the screen bucket, the language and the event's name. */
export const UMAMI_FIELDS = ["website", "hostname", "url", "referrer", "screen", "language", "name"] as const;

/** What a caller may add on top of UMAMI_FIELDS: the visitor's distinct id, an event's data and the app's version as the tag. */
export type UmamiExtras = { id?: boolean; data?: boolean; tag?: boolean };

/** Copies the allowed fields of `payload` (plus the extras `allow` names) and nothing else. */
export function pickUmamiPayload(payload: Record<string, unknown>, allow: UmamiExtras = {}): Record<string, unknown> {
  const names: string[] = [...UMAMI_FIELDS];
  if (allow.id) names.push("id");
  if (allow.data) names.push("data");
  if (allow.tag) names.push("tag");
  const copy: Record<string, unknown> = {};
  for (const name of names) if (payload[name] !== undefined) copy[name] = payload[name];
  return copy;
}

/**
 * The tracker's `before-send` hook, made from the list of fields (see apps/web/components/site/Analytics.tsx, which inlines `makeBeforeSend`'s
 * source and calls it with the list: it must not use anything outside itself, and no syntax that compiles to a helper). The hook sends only the
 * fields Umami needs (no title, which carries poem text and usernames, no data, tag, id or salt), turns the link pages' addresses (`/i/…`,
 * `/c/…`, `/g/…` at any depth, and the same under `/en`) into a pattern, and cuts every outside referrer down to its origin.
 */
export function makeBeforeSend(allowed: readonly string[]): (type: string, payload: Record<string, unknown>) => Record<string, unknown> {
  return function (type: string, payload: Record<string, unknown>): Record<string, unknown> {
    function tidy(value: unknown, outside: boolean): unknown {
      if (typeof value !== "string" || !value) return value;
      try {
        var url = new URL(value, location.href);
        if (outside && url.origin !== location.origin) return url.origin;
        var found = url.pathname.match(/^(\/en)?\/(i|c|g)\/.+$/);
        var path = found ? (found[1] || "") + "/" + found[2] + "/*" : url.pathname;
        return value.charAt(0) === "/" ? path : url.origin + path;
      } catch (error) {
        return "";
      }
    }
    var copy: Record<string, unknown> = {};
    for (var i = 0; i < allowed.length; i++) if (payload[allowed[i]!] !== undefined) copy[allowed[i]!] = payload[allowed[i]!];
    copy.url = tidy(payload.url, false);
    copy.referrer = tidy(payload.referrer, true);
    return copy;
  };
}

/** The site's hook: `makeBeforeSend(UMAMI_FIELDS)`. */
export const ybStatsBeforeSend = makeBeforeSend(UMAMI_FIELDS);

const SEND_TIMEOUT_MS = 1500;

/**
 * Posts events to Umami's batch endpoint with only a content type and the user agent it is given: no address, cookie, referer or
 * authorisation of anyone. Gives up after 1.5 s and swallows every failure, since counting must never break anything.
 */
export async function sendToUmami(
  umamiUrl: string,
  payloads: Record<string, unknown>[],
  userAgent: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  if (!umamiUrl || payloads.length === 0) return;
  try {
    const response = await fetchImpl(`${umamiUrl.replace(/\/$/, "")}/api/batch`, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": userAgent },
      body: JSON.stringify(payloads.map((payload) => ({ type: "event", payload }))),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    await response.body?.cancel();
  } catch {
    // Umami is down or slow: nothing is kept, nothing is retried.
  }
}

/** The events the apps may count, and the games `game-finished` may name. The server's strict schema and the web app's queue both read these. */
export const STATS_EVENTS = ["onboarding-done", "sign-in", "fal-done", "fal-pair-done", "challenge-shared", "invite-shared", "message-sent", "couplet-kept"] as const;
export const GAME_KINDS = ["daily", "jigsaw", "poet", "misra", "book", "match", "listen", "mosh", "duel"] as const;

/** First segments of the apps' own routes that carry a person's name or a code: a poem's path never starts with one. */
const NOT_A_POET = ["u", "i", "c", "g", "me", "messages", "people", "games", "explore", "poem", "auth", "api", "onboarding", "v1"];

const SCREEN_NAME = /^[a-z][a-z0-9-]{0,31}$/;
const POETRY_PATH = /^\/[a-z0-9_-]+(\/[a-z0-9_-]+){0,4}$/;

/** A poem's path as Ganjoor writes it: Latin lowercase segments (at most 5), at most 80 characters, and not the address of a person, a chat or a code. */
export const isPoetryPath = (value: string): boolean => value.length <= 80 && POETRY_PATH.test(value) && !NOT_A_POET.includes(value.split("/")[1]!);

/** What a `view` may be: a screen's name from the clients' list, or a poem's path. Nothing that can carry a name, a code or text. */
export const isStatsScreen = (value: string): boolean => SCREEN_NAME.test(value) || isPoetryPath(value);
