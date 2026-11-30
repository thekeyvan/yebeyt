import type { Poem } from "../poetry/models";
import { shortTitle } from "../reader/text";
import type { BookIndex, IndexedPoem } from "../library/bookIndex";
import { mainSection, type LibraryBook } from "../library/models";

/** «غزل ۲۵۵» of `/hafez/ghazal/sh255` (Fal/FalGhazal.swift). */
export function ghazalNumber(path: string): number | undefined {
  const name = path.split("/").at(-1) ?? "";
  return /^sh\d+$/.test(name) ? Number(name.slice(2)) : undefined;
}

/** A random ghazal, or the one with that number (`sessionStorage.beytFalPoem`); undefined when there is none. `random` is `Math.random`, or what a test gives. */
export function pickGhazal(poems: readonly IndexedPoem[], fixed?: number, random: () => number = Math.random): IndexedPoem | undefined {
  if (fixed !== undefined) return poems.find((poem) => ghazalNumber(poem.path) === fixed);
  return poems[Math.floor(random() * poems.length)];
}

/** The 495 ghazals of the main section of the book of Hafez, from the bundled index. */
export const hafezGhazals = (hafez: LibraryBook, index: BookIndex): IndexedPoem[] => index.poemsIn(mainSection(hafez).id);

/**
 * What «فال تو» shows: the pink tag, the first couplet on the big card, the next two fading out, the reading (undefined hides its card) and whether the
 * ghazal has a recitation (without one «بشنو» is left out).
 */
export type FalResult = {
  path: string;
  tag: string;
  first: { m1: string; m2: string };
  next: { m1: string; m2: string }[];
  reading?: string;
  canListen: boolean;
};

export function makeResult(path: string, poem: Poem, reading: string | undefined, recitations: number): FalResult {
  return {
    path,
    tag: `حافظ · ${shortTitle(poem.title)}`,
    first: poem.couplets[0] ?? { m1: "", m2: "" },
    next: poem.couplets.slice(1, 3),
    reading,
    canListen: recitations > 0,
  };
}

/** What «بیشتر» sends: the couplet, where it is from, and the site. No name and no wish. */
export const shareText = (result: FalResult): string => `${result.first.m1}\n${result.first.m2}\n— ${result.tag}\nyebeyt.com`;
