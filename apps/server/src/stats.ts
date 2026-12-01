import { z } from "@hono/zod-openapi";
import { GAME_KINDS, isStatsScreen, STATS_EVENTS } from "@yebeyt/stats";

const item = z.union([
  z.strictObject({ view: z.string().refine(isStatsScreen, "not a screen name or a poetry path") }),
  z.strictObject({ event: z.enum(STATS_EVENTS) }),
  z.strictObject({ event: z.literal("game-finished"), kind: z.enum(GAME_KINDS) }),
]);

/** The iPhone app's batch. The web app does not come here: its own server counts it (apps/webapp, `app/api/v1/stats`). */
export const statsRequestSchema = z
  .strictObject({
    app: z.literal("ios"),
    version: z.string().max(16).regex(/^\d+(\.\d+)*$/),
    system: z.string().max(16).regex(/^\d+(\.\d+)*$/),
    device: z.enum(["phone", "tablet", "desktop"]),
    lang: z.string().max(8).regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,4})*$/),
    visitor: z.uuid({ version: "v4" }),
    items: z.array(item).min(1).max(50),
  })
  .openapi("StatsBatch");
