// Ganjoor's raw JSON for a poem and a category (github.com/ganjoor/ganjoor-data). Mirrors apps/webapp/lib/poetry/raw.ts and
// `convert_poem` / `group_couplets` in tools/ganjoor/build.py (copied, not imported).
import type { Category, Couplet, Poem } from "./models";

type RawVerse = { VOrder: number; Position: string; Text: string; CoupletIndex?: number; CoupletSummary?: string };
export type RawPoem = { Id: number; Title: string; FullUrl: string; PoemSummary?: string; Metre?: { Rhythm?: string }; Verses: RawVerse[] };
type RawEntry = { Id: number; Title: string; FullUrl: string };
export type RawCategory = { Id: number; Title: string; FullUrl: string; ChildCats: RawEntry[]; Poems: RawEntry[] };

const withoutCarriageReturns = (text: string): string => text.replaceAll("\r", "");
const aiLabel = "هوش مصنوعی:";

/** A Ganjoor note without carriage returns and without the «هوش مصنوعی:» label, and whether it had the label. */
export function aiNote(raw: string): { text: string; ai: boolean } {
  const note = withoutCarriageReturns(raw);
  return note.startsWith(aiLabel) ? { text: note.slice(aiLabel.length).trim(), ai: true } : { text: note, ai: false };
}

/** Verses → couplets, grouped by `CoupletIndex`. Left and CenteredVerse2 are the second hemistich; comments are editor notes and dropped. */
export function groupCouplets(verses: RawVerse[]): Couplet[] {
  const couplets: Couplet[] = [];
  let index: number | undefined;
  let hasFirst = false;
  let hasSecond = false;
  const ordered = [...verses].filter((verse) => verse.Position !== "Comment").sort((a, b) => a.VOrder - b.VOrder);
  for (const verse of ordered) {
    const isSecond = verse.Position === "Left" || verse.Position === "CenteredVerse2";
    if (couplets.length === 0 || verse.CoupletIndex !== index || (isSecond ? hasSecond : hasFirst)) {
      couplets.push({ m1: "", m2: "" });
      index = verse.CoupletIndex;
      hasFirst = false;
      hasSecond = false;
    }
    const couplet = couplets[couplets.length - 1]!;
    const text = withoutCarriageReturns(verse.Text);
    if (isSecond) {
      couplet.m2 = text;
      hasSecond = true;
    } else {
      couplet.m1 = text;
      hasFirst = true;
    }
    if (couplet.meaning === undefined && verse.CoupletSummary) {
      const note = aiNote(verse.CoupletSummary);
      if (note.text) {
        couplet.meaning = note.text;
        if (note.ai) couplet.ai = true;
      }
    }
  }
  return couplets;
}

export function poemFromRaw(raw: RawPoem): Poem {
  const note = raw.PoemSummary === undefined ? undefined : aiNote(raw.PoemSummary);
  const poem: Poem = { id: raw.Id, title: raw.Title, path: raw.FullUrl, couplets: groupCouplets(raw.Verses) };
  if (note?.text) {
    poem.summary = note.text;
    if (note.ai) poem.summaryAi = true;
  }
  if (raw.Metre?.Rhythm) poem.rhythm = raw.Metre.Rhythm;
  return poem;
}

export function categoryFromRaw(raw: RawCategory): Category {
  return {
    id: raw.Id,
    title: raw.Title,
    path: raw.FullUrl,
    poems: raw.Poems.map(({ Id, Title, FullUrl }) => ({ id: Id, title: Title, path: FullUrl })),
    children: raw.ChildCats.map(({ Title, FullUrl }) => ({ title: Title, path: FullUrl })),
  };
}
