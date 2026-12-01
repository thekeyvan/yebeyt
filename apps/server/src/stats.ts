import { z } from "@hono/zod-openapi";
import { GAME_KINDS, isStatsScreen, STATS_EVENTS } from "@yebeyt/stats";

const item = z.union([
  z.strictObject({ view: z.string().refine(isStatsScreen, "not a screen name or a poetry path") }),
  z.strictObject({ event: z.enum(STATS_EVENTS) }),
  z.strictObject({ event: z.literal("game-finished"), kind: z.enum(GAME_KINDS) }),
]);

export const statsRequestSchema = z
  .strictObject({
    app: z.enum(["ios", "web"]),
    version: z.string().max(16).regex(/^\d+(\.\d+)*$/),
    system: z.string().max(16).regex(/^\d+(\.\d+)*$/),
    device: z.enum(["phone", "tablet", "desktop"]),
    lang: z.string().max(8).regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,4})*$/),
    visitor: z.uuid({ version: "v4" }),
    items: z.array(item).min(1).max(50),
  })
  .openapi("StatsBatch");

export type StatsBatch = z.infer<typeof statsRequestSchema>;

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

/** One Umami event for each item of the batch, with only the fields the allowlist lets through (the caller passes them through `pickUmamiPayload`). */
export function umamiPayloads(batch: StatsBatch, websiteId: string): Record<string, unknown>[] {
  const base = {
    website: websiteId,
    hostname: batch.app === "ios" ? "ios.yebeyt.com" : "app.yebeyt.com",
    screen: SCREENS[batch.device],
    language: batch.lang,
    id: batch.visitor,
    tag: batch.version,
  };
  return batch.items.map((i) => {
    if ("view" in i) return { ...base, url: i.view.startsWith("/") ? i.view : `/${i.view}` };
    return { ...base, url: "/", name: i.event, ...("kind" in i ? { data: { kind: i.kind } } : {}) };
  });
}
