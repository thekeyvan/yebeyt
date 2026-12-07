import { createRoute, z } from "@hono/zod-openapi";
import { and, asc, desc, eq, isNotNull, ne, sql } from "drizzle-orm";
import { users } from "../db/schema.js";
import type { Deps } from "../deps.js";
import { errorResponse } from "../errors.js";
import { friendIds, shortPersonSchema } from "../people.js";
import { newRouter } from "../router.js";
import { notBlockedWith } from "../social.js";
import { DEMO_PREFIX } from "../usernames.js";
import { weekOf } from "../week.js";

const security = [{ bearerAuth: [] }];
const MAX_SUGGESTIONS = 10;

const suggestionSchema = shortPersonSchema
  .extend({ why: z.enum(["taste", "league", "friends"]).openapi({ description: "`taste`: a favourite poet in common. `league`: the same league group this week. `friends`: a friend of a friend." }) })
  .openapi("PersonSuggestion");
const suggestionsSchema = z.object({ items: z.array(suggestionSchema).max(MAX_SUGGESTIONS) }).openapi("PersonSuggestions");

export function suggestionRoutes(deps: Deps) {
  const app = newRouter();
  const { db } = deps;

  app.openapi(
    createRoute({
      method: "get",
      path: "/v1/people/suggestions",
      tags: ["follows"],
      summary: "People I may want to follow",
      description:
        `Up to ${MAX_SUGGESTIONS} people with a public page whom I do not follow and am not friends with, never anyone blocked either way, myself or the house account. ` +
        "Each has a `why`: `taste` (a poet in common in the taste chosen in onboarding, `PUT /v1/me/taste`), else `league` (the same league group this week), else `friends` (a friend of a friend). Taste first, then league, then friends; newest accounts first within each.",
      security,
      responses: {
        200: { description: "The people.", content: { "application/json": { schema: suggestionsSchema } } },
        401: errorResponse("Not signed in."),
      },
    }),
    async (c) => {
      const me = c.get("userId");
      const week = weekOf(deps.now());
      const why = sql<"taste" | "league" | "friends" | null>`case
        when ${users.tastePoets} && (select t.taste_poets from users t where t.id = ${me}) then 'taste'
        when exists (select 1 from league_members a join league_members b on a.group_id = b.group_id where a.user_id = ${me} and b.user_id = ${users.id} and a.week = ${week}) then 'league'
        when exists (select 1 from friendships f where (f.user_low = ${users.id} and f.user_high in ${friendIds(me)}) or (f.user_high = ${users.id} and f.user_low in ${friendIds(me)})) then 'friends'
      end`;
      const rows = await db
        .select({ username: users.username, displayName: users.displayName, avatar: users.avatar, why })
        .from(users)
        .where(
          and(
            eq(users.visibility, "public"),
            eq(users.isHouse, false),
            isNotNull(users.username),
            sql`${users.username} not like ${`${DEMO_PREFIX}%`}`,
            ne(users.id, me),
            sql`${users.id} not in ${friendIds(me)}`,
            sql`not exists (select 1 from follows fo where fo.follower_id = ${me} and fo.followee_id = ${users.id})`,
            notBlockedWith(me, users.id),
            sql`${why} is not null`,
          ),
        )
        .orderBy(sql`case ${why} when 'taste' then 0 when 'league' then 1 else 2 end`, desc(users.createdAt), asc(users.id))
        .limit(MAX_SUGGESTIONS);
      return c.json({ items: rows.map((r) => ({ username: r.username!, displayName: r.displayName, avatar: r.avatar, why: r.why! })) }, 200);
    },
  );

  return app;
}
