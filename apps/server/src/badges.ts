import { and, asc, eq } from "drizzle-orm";
import type { Db } from "./db/index.js";
import { dailyResults, moshMoves } from "./db/schema.js";

/** Days in a row of solved daily puzzles that earn the first badge. */
const STREAK_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The ids of the badges a person has earned, as the apps name them. Only the badges the server has the data for are here:
 * `streak7` (seven days in a row of solved daily puzzles) and `firstMosh` (a move in a مشاعره). `hafez` and `read100` count
 * things only the phone and the browser see (right Hafez answers, couplets read), so they are never in this list.
 */
export async function badgesOf(db: Db, userId: string): Promise<string[]> {
  const badges: string[] = [];
  const days = await db.select({ date: dailyResults.date }).from(dailyResults).where(and(eq(dailyResults.userId, userId), eq(dailyResults.solved, true))).orderBy(asc(dailyResults.date));
  let run = 0;
  let longest = 0;
  let previous: number | null = null;
  for (const { date } of days) {
    const day = Date.parse(`${date}T00:00:00Z`);
    run = previous !== null && day - previous === DAY_MS ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  if (longest >= STREAK_DAYS) badges.push("streak7");
  const [mosh] = await db.select({ n: moshMoves.n }).from(moshMoves).where(eq(moshMoves.userId, userId)).limit(1);
  if (mosh) badges.push("firstMosh");
  return badges;
}
