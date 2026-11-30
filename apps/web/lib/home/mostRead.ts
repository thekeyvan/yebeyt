import { readData } from "../data";
import type { IndexRow, Library } from "./types";

export type MostRead = { number: number; first: string; path: string };

/** The `count` poems of the rows with the most recitations (the lower number first among equals). A poem's slug is `sh<number>`. */
export function pickMostRead(rows: readonly IndexRow[], sectionPath: string, count: number): MostRead[] {
  return rows
    .map((row) => ({ number: Number(row[2].replace(/^sh/, "")), first: row[3], path: `${sectionPath}/${row[2]}`, recitations: row[6] }))
    .sort((a, b) => b.recitations - a.recitations || a.number - b.number)
    .slice(0, count)
    .map(({ number, first, path }) => ({ number, first, path }));
}

export const HAFEZ_GHAZAL = "/hafez/ghazal";

/** The most-read Hafez ghazals and how many ghazals there are in all. */
export function hafezMostRead(count = 8): { top: MostRead[]; total: number } {
  const book = readData<Library>("library.json").books.find((b) => b.path === "/hafez")!;
  const section = book.sections!.find((s) => s.path === HAFEZ_GHAZAL)!;
  const rows = readData<{ poems: IndexRow[] }>(`index-${book.id}.json`).poems.filter((row) => row[1] === section.id);
  return { top: pickMostRead(rows, HAFEZ_GHAZAL, count), total: rows.length };
}
