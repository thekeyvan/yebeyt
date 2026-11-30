import { hafezMostRead } from "../home/mostRead";
import { cleanText } from "../poetry/text";
import { loadPoem } from "../poetry/source";
import { falReading } from "./reading";

export type FalEntry = { n: number; path: string; m1: string; m2: string; reading: string | null; ai: boolean };

/** How many ghazals the fal draws from (all of the divan's, 495). */
export const ghazalCount = (): number => hafezMostRead(1).total;

/** The ghazal a fal opens: its first couplet and the reading. `n` is the ghazal's number, 1 to the count; anything else is null. */
export async function falEntry(n: number): Promise<FalEntry | null> {
  if (!Number.isInteger(n) || n < 1 || n > ghazalCount()) return null;
  const poem = await loadPoem(`/hafez/ghazal/sh${n}`);
  const first = poem?.couplets[0];
  if (!poem || !first) return null;
  const read = falReading(poem);
  return { n, path: poem.path, m1: cleanText(first.m1), m2: cleanText(first.m2), reading: read?.reading ?? null, ai: read?.ai ?? false };
}

/** The `n` of an address: digits only, no leading zero. */
export const parseN = (text: string): number => (/^[1-9]\d{0,2}$/.test(text) ? Number(text) : NaN);
