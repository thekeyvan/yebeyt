import { and, or, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import { z } from "@hono/zod-openapi";
import type { Db } from "./db/index.js";
import { dailyResults, reactions } from "./db/schema.js";
import { mayShare } from "./visibility.js";

export const PAGE_SIZE = 30;

export type Cursor = { at: Date; tie: string };

/** The cursor is the last item's "<time>|<tie>", where `tie` tells apart items of the same time (user, kind and key or date). */
export function parseCursor(cursor: string): Cursor | null {
  const bar = cursor.indexOf("|");
  if (bar < 0) return null;
  const time = cursor.slice(0, bar);
  const at = new Date(time);
  const tie = cursor.slice(bar + 1);
  // Re-printing the date must give the same text, which refuses dates that do not exist (30 February).
  if (Number.isNaN(at.getTime()) || at.toISOString() !== time || tie.length === 0) return null;
  return { at, tie };
}
export const cursorSchema = z.string().max(400).refine((v) => parseCursor(v) !== null);

/** Which authors, whose activity, and how far back: `authors` makes the condition on the author column. */
export type ActivityQuery = { viewer: string; authors: (userId: SQLWrapper) => SQL; cursor: Cursor | null; since?: Date };

// Both kinds of item come out as the same columns. `tie` is compared as bytes ("C"), so the order is the same everywhere.
const tieOf = (expr: SQL) => sql<string>`(${expr}) collate "C"`;
const before = (cursor: Cursor | null, at: SQL, tie: SQL) =>
  cursor ? or(sql`${at} < ${cursor.at.toISOString()}::timestamptz`, and(sql`${at} = ${cursor.at.toISOString()}::timestamptz`, sql`${tie} < ${cursor.tie}`)) : undefined;
const since = (date: Date | undefined, at: SQL) => (date ? sql`${at} >= ${date.toISOString()}::timestamptz` : undefined);

/** Likes and reposts of the authors that the viewer may see (each author's `reactionsVisibility`). */
export function reactionRows(db: Db, q: ActivityQuery) {
  const tie = tieOf(sql`${reactions.userId}::text || ':' || ${reactions.kind} || ':' || ${reactions.key}`);
  return db
    .select({
      kind: sql<string>`${reactions.kind}::text`.as("kind"),
      userId: sql<string>`${reactions.userId}`.as("user_id"),
      key: sql<string | null>`${reactions.key}::text`.as("key"),
      date: sql<string | null>`null::text`.as("date"),
      tries: sql<number | null>`null::int`.as("tries"),
      happenedAt: sql<Date>`${reactions.createdAt}`.mapWith(reactions.createdAt).as("happened_at"),
      tie: tie.as("tie"),
    })
    .from(reactions)
    .where(and(q.authors(reactions.userId), mayShare(sql`${q.viewer}::uuid`, reactions.userId, "reactions"), since(q.since, sql`${reactions.createdAt}`), before(q.cursor, sql`${reactions.createdAt}`, tie)));
}

/** Daily puzzles the authors solved that the viewer may see (each author's `dailyVisibility`). */
export function dailyRows(db: Db, q: ActivityQuery) {
  const tie = tieOf(sql`${dailyResults.userId}::text || ':daily:' || ${dailyResults.date}::text`);
  return db
    .select({
      kind: sql<string>`'daily'::text`.as("kind"),
      userId: sql<string>`${dailyResults.userId}`.as("user_id"),
      key: sql<string | null>`null::text`.as("key"),
      date: sql<string | null>`${dailyResults.date}::text`.as("date"),
      tries: sql<number | null>`${dailyResults.tries}::int`.as("tries"),
      happenedAt: sql<Date>`${dailyResults.createdAt}`.mapWith(dailyResults.createdAt).as("happened_at"),
      tie: tie.as("tie"),
    })
    .from(dailyResults)
    .where(and(sql`${dailyResults.solved}`, q.authors(dailyResults.userId), mayShare(sql`${q.viewer}::uuid`, dailyResults.userId, "daily"), since(q.since, sql`${dailyResults.createdAt}`), before(q.cursor, sql`${dailyResults.createdAt}`, tie)));
}

export type ActivityRow = Awaited<ReturnType<typeof reactionRows>>[number];

/** The row as an API item without its person. */
export const itemOf = (r: ActivityRow) => ({
  type: r.kind as "like" | "repost" | "daily",
  ...(r.key ? { key: r.key } : {}),
  ...(r.date ? { date: r.date } : {}),
  ...(r.tries ? { tries: r.tries } : {}),
  at: r.happenedAt.toISOString(),
});

export const nextCursorOf = (rows: ActivityRow[], page: number): string | null => {
  const last = rows[page - 1];
  return rows.length > page && last ? `${last.happenedAt.toISOString()}|${last.tie}` : null;
};
