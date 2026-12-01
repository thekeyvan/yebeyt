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

/** What one batch of the apps' usage stats holds: the same on the wire from the iPhone app and the web app. */
export type StatsItem = { view: string } | { event: (typeof STATS_EVENTS)[number] } | { event: "game-finished"; kind: (typeof GAME_KINDS)[number] };
export type StatsBatch = {
  app: "ios" | "web";
  version: string;
  system: string;
  device: "phone" | "tablet" | "desktop";
  lang: string;
  visitor: string;
  items: StatsItem[];
};

const VERSION = /^\d+(\.\d+)*$/;
const LANGUAGE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,4})*$/;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const hasOnly = (value: Record<string, unknown>, keys: string[]): boolean => Object.keys(value).length === keys.length && keys.every((key) => key in value);

function parseItem(value: unknown): StatsItem | undefined {
  if (!isRecord(value)) return undefined;
  if (hasOnly(value, ["view"])) return typeof value.view === "string" && isStatsScreen(value.view) ? { view: value.view } : undefined;
  if (hasOnly(value, ["event"])) return (STATS_EVENTS as readonly unknown[]).includes(value.event) ? { event: value.event as (typeof STATS_EVENTS)[number] } : undefined;
  if (hasOnly(value, ["event", "kind"]) && value.event === "game-finished") return (GAME_KINDS as readonly unknown[]).includes(value.kind) ? { event: "game-finished", kind: value.kind as (typeof GAME_KINDS)[number] } : undefined;
  return undefined;
}

/**
 * The strict check of a batch for the app `app`: exactly these keys, nothing else, at most 50 items, each a screen, a named event or a finished game.
 * Anything outside it gives undefined. (The server's own OpenAPI schema says the same in Zod; its test and this one hold the same cases.)
 */
export function parseStatsBatch(value: unknown, app: "ios" | "web"): StatsBatch | undefined {
  if (!isRecord(value) || !hasOnly(value, ["app", "version", "system", "device", "lang", "visitor", "items"])) return undefined;
  const { version, system, device, lang, visitor, items } = value;
  if (value.app !== app) return undefined;
  if (typeof version !== "string" || version.length > 16 || !VERSION.test(version)) return undefined;
  if (typeof system !== "string" || system.length > 16 || !VERSION.test(system)) return undefined;
  if (device !== "phone" && device !== "tablet" && device !== "desktop") return undefined;
  if (typeof lang !== "string" || lang.length > 8 || !LANGUAGE.test(lang)) return undefined;
  if (typeof visitor !== "string" || !UUID_V4.test(visitor)) return undefined;
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) return undefined;
  const parsed: StatsItem[] = [];
  for (const item of items) {
    const ok = parseItem(item);
    if (!ok) return undefined;
    parsed.push(ok);
  }
  return { app, version, system, device, lang, visitor, items: parsed };
}

/** The screen sizes Umami is told: one fixed bucket per device class, never the real size. */
const SCREENS = { phone: "390x844", tablet: "820x1180", desktop: "1440x900" } as const;

/** The user agent Umami reads the system and device from, made from the app, the device class and the system version only; the client's own is never used. */
export function umamiUserAgent(app: "ios" | "web", device: "phone" | "tablet" | "desktop", system: string): string {
  if (app === "ios") {
    const v = system.replaceAll(".", "_");
    return device === "tablet"
      ? `Mozilla/5.0 (iPad; CPU OS ${v} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148`
      : `Mozilla/5.0 (iPhone; CPU iPhone OS ${v} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148`;
  }
  if (device === "desktop") return "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
  if (device === "tablet") return "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
  return "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
}

/** One Umami event for each item of the batch, already cut to the allowlist (`pickUmamiPayload`): the visitor goes as the distinct id, the version as the tag. */
export function umamiPayloads(batch: StatsBatch, websiteId: string): Record<string, unknown>[] {
  const base = {
    website: websiteId,
    hostname: batch.app === "ios" ? "ios.yebeyt.com" : "app.yebeyt.com",
    screen: SCREENS[batch.device],
    language: batch.lang,
    id: batch.visitor,
    tag: batch.version,
  };
  return batch.items.map((item) => {
    const payload = "view" in item ? { ...base, url: item.view.startsWith("/") ? item.view : `/${item.view}` } : { ...base, url: "/", name: item.event, ...("kind" in item ? { data: { kind: item.kind } } : {}) };
    return pickUmamiPayload(payload, { id: true, data: true, tag: true });
  });
}

/** Counts a batch: maps it to Umami's events and sends them with the user agent made from the batch. Never throws. */
export function countStats(umamiUrl: string, websiteId: string, batch: StatsBatch, fetchImpl: typeof fetch = fetch): Promise<void> {
  return sendToUmami(umamiUrl, umamiPayloads(batch, websiteId), umamiUserAgent(batch.app, batch.device, batch.system), fetchImpl);
}
