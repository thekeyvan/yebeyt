import { readData } from "../data";
import type { DeckCouplet } from "../home/types";
import { persianNumber } from "../persian";
import { tehranDayNumber } from "../tehran";
import { pickPuzzle } from "./dailyPuzzle";
import { wordsOf } from "./letters";

/** How many tries the puzzle gives (apps/webapp `DailyGame.maxTries`, the number its card shows). */
export const DAILY_TRIES = 3;

/** A piece of the hemistich: a word that is shown, or the slots (one per letter) of the hidden one. */
export type Piece = { text: string } | { slots: number };

/** What the page may know of today's puzzle: the shown words and the number of slots, never the answer. */
export type TodayPuzzle = { pieces: Piece[]; chip: string };

const dayAndMonth = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: "Asia/Tehran", day: "numeric", month: "long" });

/** «معمای امروز · ۱۰ آذر · ۳ فرصت» */
export const dailyChip = (date: Date): string => `معمای امروز · ${dayAndMonth.format(date)} · ${persianNumber(DAILY_TRIES)} فرصت`;

/** The hemistich of a day's puzzle with the hidden word turned into slots, the same one the web app shows for that Tehran day. */
export function todayPuzzle(date: Date = new Date()): TodayPuzzle | undefined {
  const puzzle = pickPuzzle(tehranDayNumber(date), readData<DeckCouplet[]>("games.json"));
  if (!puzzle) return undefined;
  const hemistich = puzzle.inSecondHemistich ? puzzle.couplet.m2 : puzzle.couplet.m1;
  const pieces = wordsOf(hemistich).map((text, index): Piece => (index === puzzle.wordIndex ? { slots: puzzle.letterCount } : { text }));
  return { pieces, chip: dailyChip(date) };
}
