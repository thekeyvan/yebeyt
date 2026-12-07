import { createRoute, z } from "@hono/zod-openapi";
import { inArray, type SQLWrapper, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";
import { type ActivityRow, cursorSchema, dailyRows, itemOf, nextCursorOf, PAGE_SIZE, parseCursor, reactionRows } from "../activity.js";
import { reactions, users } from "../db/schema.js";
import type { Deps } from "../deps.js";
import { errorResponse } from "../errors.js";
import { friendIds, shortPersonSchema } from "../people.js";
import { newRouter } from "../router.js";
import { coupletKeySchema } from "../schemas.js";
import { notBlockedWith } from "../social.js";

const security = [{ bearerAuth: [] }];
const FEED_PAGE = PAGE_SIZE;
/** A page with fewer fresh items than this (from the last week) is filled up with suggestions. */
const FILL_UP_BELOW = 10;
const FRESH_DAYS = 7;
const POPULAR_HOURS = 48;
const CANDIDATES = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

const itemSchema = z
  .object({
    type: z.enum(["like", "repost", "daily"]),
    user: shortPersonSchema,
    key: coupletKeySchema.optional().openapi({ description: "The couplet, for a like or a repost." }),
    date: z.string().optional().openapi({ example: "2026-06-01", description: "The Tehran day, for a daily result." }),
    tries: z.number().int().optional().openapi({ description: "Tries it took, for a daily result." }),
    at: z.iso.datetime(),
    suggested: z.boolean().openapi({ description: "True for an item of someone I do not follow, added to fill up a quiet feed (the app tags it «پیشنهاد»)." }),
  })
  .openapi("FeedItem");
const feedSchema = z
  .object({ items: z.array(itemSchema), nextCursor: z.string().nullable().openapi({ description: "Pass as `cursor` for the next page; null on the last page." }) })
  .openapi("Feed");

export function feedRoutes(deps: Deps) {
  const app = newRouter();
  const { db } = deps;

  app.openapi(
    createRoute({
      method: "get",
      path: "/v1/feed",
      tags: ["feed"],
      summary: "What my friends and the people I follow did: the home «تازه‌ها» feed",
      description:
        "Newest first, 30 a page, from friends and from the people I follow. What a person shows is their own choice: likes and reposts by `reactionsAudience`, solved daily puzzles by `dailyAudience` " +
        "(`everyone` counts as `friends` while their page is private, `me` hides it from everyone). Taking back a like, or ending the friendship or the follow, removes the item. " +
        `With \`suggest=1\`, on the first page, when fewer than ${FILL_UP_BELOW} items are from the last ${FRESH_DAYS} days, it adds items of public people I do not follow (the house account «یه بیت» too), never anyone blocked either way, ` +
        `ranked by the reactions their couplet got in the last ${POPULAR_HOURS} hours, one person once, after the others, with \`suggested: true\`.`,
      security,
      request: { query: z.object({ cursor: cursorSchema.optional(), suggest: z.literal("1").optional().openapi({ description: "Send `1` to get the fill-up of suggested items; without it the feed is friends and follows only." }) }) },
      responses: {
        200: { description: "A page of items.", content: { "application/json": { schema: feedSchema } } },
        400: errorResponse("A malformed cursor."),
        401: errorResponse("Not signed in."),
      },
    }),
    async (c) => {
      const me = c.get("userId");
      const { cursor: given, suggest } = c.req.valid("query");
      const cursor = given ? parseCursor(given)! : null;
      const followed = sql`(select followee_id from follows where follower_id = ${me})`;

      const query = { viewer: me, authors: (u: SQLWrapper) => sql`(${u} in ${friendIds(me)} or ${u} in ${followed})`, cursor };
      const rows = await unionAll(reactionRows(db, query), dailyRows(db, query))
        .orderBy(sql`happened_at desc, tie desc`)
        .limit(FEED_PAGE + 1);
      const page = rows.slice(0, FEED_PAGE);

      const now = deps.now();
      const fresh = page.filter((r) => r.happenedAt.getTime() >= now.getTime() - FRESH_DAYS * DAY_MS).length;
      const suggested = suggest && !cursor && fresh < FILL_UP_BELOW ? await suggestedItems(me, FILL_UP_BELOW - fresh, now) : [];

      const everyone = [...page, ...suggested];
      const people = everyone.length
        ? await db
            .select({ id: users.id, username: users.username, displayName: users.displayName, avatar: users.avatar })
            .from(users)
            .where(inArray(users.id, [...new Set(everyone.map((r) => r.userId))]))
        : [];
      const byId = new Map(people.map((p) => [p.id, { username: p.username!, displayName: p.displayName, avatar: p.avatar }]));
      const toItem = (r: ActivityRow, isSuggested: boolean) => ({ ...itemOf(r), user: byId.get(r.userId)!, suggested: isSuggested });
      return c.json({ items: [...page.map((r) => toItem(r, false)), ...suggested.map((r) => toItem(r, true))], nextCursor: nextCursorOf(rows, FEED_PAGE) }, 200);
    },
  );

  /** `need` items of public people I neither follow nor am friends with: the couplets with the most reactions in the last 48 hours first, one item a person. */
  async function suggestedItems(me: string, need: number, now: Date): Promise<ActivityRow[]> {
    const strangers = (u: SQLWrapper) =>
      sql`(${u} <> ${me} and exists (select 1 from users named where named.id = ${u} and named.username is not null and named.username not like 'demo.%') and ${u} not in ${friendIds(me)} and ${u} not in (select followee_id from follows where follower_id = ${me}) and ${notBlockedWith(me, u)})`;
    const query = { viewer: me, authors: strangers, cursor: null, since: new Date(now.getTime() - FRESH_DAYS * DAY_MS) };
    const candidates = await unionAll(reactionRows(db, query), dailyRows(db, query)).orderBy(sql`happened_at desc, tie desc`).limit(CANDIDATES);
    const keys = [...new Set(candidates.flatMap((r) => (r.key ? [r.key] : [])))];
    const popularity = new Map<string, number>();
    if (keys.length) {
      const since = new Date(now.getTime() - POPULAR_HOURS * 3_600_000).toISOString();
      const counted = await db
        .select({ key: reactions.key, n: sql<number>`count(*)::int` })
        .from(reactions)
        .where(sql`${inArray(reactions.key, keys)} and ${reactions.createdAt} >= ${since}::timestamptz`)
        .groupBy(reactions.key);
      for (const { key, n } of counted) popularity.set(key, n);
    }
    const score = (r: ActivityRow) => (r.key ? (popularity.get(r.key) ?? 0) : 0);
    const ranked = [...candidates].sort((a, b) => score(b) - score(a) || b.happenedAt.getTime() - a.happenedAt.getTime() || (a.tie < b.tie ? 1 : -1));
    const seen = new Set<string>();
    const picked: ActivityRow[] = [];
    for (const r of ranked) {
      if (picked.length >= need) break;
      if (seen.has(r.userId)) continue;
      seen.add(r.userId);
      picked.push(r);
    }
    return picked;
  }

  return app;
}
