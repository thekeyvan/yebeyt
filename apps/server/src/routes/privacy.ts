import { createRoute, z } from "@hono/zod-openapi";
import { eq } from "drizzle-orm";
import { privacySettings } from "../db/schema.js";
import type { Deps } from "../deps.js";
import { errorResponse } from "../errors.js";
import { announcePresence } from "../presence.js";
import { newRouter } from "../router.js";
import { AUDIENCE_DEFAULTS } from "../visibility.js";

const audienceSchema = z.enum(["everyone", "friends", "me"]).openapi("Audience", { description: "`everyone` shows it to anyone while my page is public, and to friends only while it is private." });
const legacySchema = z.enum(["friends", "me"]);
const others = {
  findableByEmail: z.boolean().openapi({ description: "Whether people who have my email in their contacts may find me." }),
  showOnline: z.boolean(),
  inGlobalLeaderboard: z.boolean(),
  messagesFrom: z.enum(["all", "friends"]),
  gameInvitesFrom: z.enum(["all", "friends"]),
  allowReposts: z.boolean(),
};
const settingsSchema = z
  .object({
    keptVisibility: legacySchema.openapi({ description: "Older apps: who sees my divan, `everyone` shown as `friends`. Use `keptAudience`." }),
    dailyVisibility: legacySchema.openapi({ description: "Older apps: who sees my daily puzzles, `everyone` shown as `friends`. Use `dailyAudience`." }),
    keptAudience: audienceSchema.openapi({ description: "Who sees my divan." }),
    dailyAudience: audienceSchema.openapi({ description: "Who sees the daily puzzles I solved." }),
    reactionsAudience: audienceSchema.openapi({ description: "Who sees my likes and reposts." }),
    ...others,
  })
  .openapi("PrivacySettings");
const patchSchema = z
  .object({
    keptVisibility: legacySchema.openapi({ description: "Older apps. Also sets `reactionsAudience` when that is not sent." }),
    dailyVisibility: legacySchema,
    keptAudience: audienceSchema,
    dailyAudience: audienceSchema,
    reactionsAudience: audienceSchema,
    ...others,
  })
  .partial()
  .strict()
  .openapi("PrivacyPatch");

type Settings = z.infer<typeof settingsSchema>;
type Patch = z.infer<typeof patchSchema>;
type Row = typeof privacySettings.$inferSelect;

const legacy = (audience: "everyone" | "friends" | "me") => (audience === "me" ? "me" : "friends");

/** The stored row as the API shows it: the two older fields stay two-valued (`everyone` is `friends`) so apps that do not know it still decode. */
const toSettings = (row: Omit<Row, "userId">): Settings => ({
  keptVisibility: legacy(row.keptVisibility),
  dailyVisibility: legacy(row.dailyVisibility),
  keptAudience: row.keptVisibility,
  dailyAudience: row.dailyVisibility,
  reactionsAudience: row.reactionsVisibility,
  findableByEmail: row.findableByEmail,
  showOnline: row.showOnline,
  inGlobalLeaderboard: row.inGlobalLeaderboard,
  messagesFrom: row.messagesFrom,
  gameInvitesFrom: row.gameInvitesFrom,
  allowReposts: row.allowReposts,
});

/** A patch as columns. The new field wins over the older one; an older app's divan switch also decides who sees the likes, as it did before they were split. */
function toColumns(patch: Patch): Partial<Omit<Row, "userId">> {
  const { keptVisibility, dailyVisibility, keptAudience, dailyAudience, reactionsAudience, ...rest } = patch;
  const kept = keptAudience ?? keptVisibility;
  const daily = dailyAudience ?? dailyVisibility;
  const reactions = reactionsAudience ?? keptVisibility;
  return {
    ...rest,
    ...(kept ? { keptVisibility: kept } : {}),
    ...(daily ? { dailyVisibility: daily } : {}),
    ...(reactions ? { reactionsVisibility: reactions } : {}),
  };
}

export const PRIVACY_DEFAULTS: Omit<Row, "userId"> = {
  keptVisibility: AUDIENCE_DEFAULTS.kept,
  reactionsVisibility: AUDIENCE_DEFAULTS.reactions,
  dailyVisibility: AUDIENCE_DEFAULTS.daily,
  findableByEmail: true,
  showOnline: true,
  inGlobalLeaderboard: false,
  messagesFrom: "friends",
  gameInvitesFrom: "all",
  allowReposts: true,
};

const security = [{ bearerAuth: [] }];
const okResponse = {
  200: { description: "The settings.", content: { "application/json": { schema: settingsSchema } } },
  401: errorResponse("Not signed in."),
};

export function privacyRoutes(deps: Deps) {
  const app = newRouter();
  const { db } = deps;

  const load = async (userId: string): Promise<Settings> => {
    const [row] = await db.select().from(privacySettings).where(eq(privacySettings.userId, userId));
    if (!row) return toSettings(PRIVACY_DEFAULTS);
    const { userId: _id, ...stored } = row;
    return toSettings(stored);
  };

  app.openapi(
    createRoute({
      method: "get",
      path: "/v1/me/privacy",
      tags: ["me"],
      summary: "Who may see and reach me",
      description: "The stored settings, or the defaults when none were stored.",
      security,
      responses: okResponse,
    }),
    async (c) => c.json(await load(c.get("userId")), 200),
  );

  app.openapi(
    createRoute({
      method: "put",
      path: "/v1/me/privacy",
      tags: ["me"],
      summary: "Change some privacy settings",
      description: "Only the fields sent change; the rest keep their value (or the default).",
      security,
      request: { body: { required: true, content: { "application/json": { schema: patchSchema } } } },
      responses: { ...okResponse, 400: errorResponse("Bad request.") },
    }),
    async (c) => {
      const userId = c.get("userId");
      const patch = c.req.valid("json");
      const columns = toColumns(patch);
      if (Object.keys(patch).length > 0) {
        await db
          .insert(privacySettings)
          .values({ ...PRIVACY_DEFAULTS, ...columns, userId })
          .onConflictDoUpdate({ target: privacySettings.userId, set: columns });
        // Turning «آنلاین» off or on while connected: the people they chat with are told they went offline or online.
        if (patch.showOnline !== undefined && deps.hub.isOnline(userId)) await announcePresence(deps, userId, patch.showOnline, !patch.showOnline);
      }
      return c.json(await load(userId), 200);
    },
  );

  return app;
}
