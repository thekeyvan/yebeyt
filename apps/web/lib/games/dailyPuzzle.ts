// Mirrors apps/webapp/lib/games/dailyPuzzle.ts `pickPuzzle` (the phone's DailyPuzzle.swift): the couplet and the hidden word of a Tehran day, without the keyboard.
import type { DeckCouplet } from "../home/types";
import { lettersOf, wordsOf } from "./letters";
import { SeededGenerator } from "./seeded";

/** Too easy or too common to hide, compared as letters. */
const STOP_WORDS: ReadonlySet<string> = new Set(
  "این آن اگر همه هر هم چون چو چنین چنان کجا کنون نیز پس مگر بود است شد شود باشد کرد کند دارد نه نی من تو او ما شما ایشان مرا ترا وین وان کان کین کز زان زین بدین بدان همچو همی بر در از به با تا که را یا ور اندر بی ای هیچ جز آنکه".split(" "),
);
const LETTERS = { min: 3, max: 6 };

export type DailyPuzzle = {
  couplet: DeckCouplet;
  /** The hidden word as written, with its diacritics. */
  word: string;
  letterCount: number;
  inSecondHemistich: boolean;
  /** Where the word is among the words of its hemistich. */
  wordIndex: number;
};

function candidates(hemistich: string): { index: number; word: string; letters: string; letterCount: number }[] {
  return wordsOf(hemistich).flatMap((word, index) => {
    const letters = lettersOf(word);
    return letters && letters.length >= LETTERS.min && letters.length <= LETTERS.max && !STOP_WORDS.has(letters.join("")) ? [{ index, word, letters: letters.join(""), letterCount: letters.length }] : [];
  });
}

/** The letters of every word the couplet shows, each word's joined; the parts of a half-space word count one by one («خانه‌ی» shows «خانه»). */
function shownWords({ m1, m2 }: DeckCouplet): string[] {
  return `${m1} ${m2}`.split(/[\s\u200c]+/).flatMap((word) => lettersOf(word)?.join("") ?? []);
}

/** The puzzle of a Tehran day (`dayNumber`: days since 1970-01-01): from a day-seeded start in the deck, the first couplet with a fitting word that is nowhere else in it. */
export function pickPuzzle(dayNumber: number, deck: readonly DeckCouplet[]): DailyPuzzle | undefined {
  const count = deck.length;
  if (count === 0) return undefined;
  const generator = new SeededGenerator(BigInt.asUintN(64, BigInt(dayNumber) * 0x2545f4914f6cdd1dn));
  const start = generator.below(count);
  for (let step = 0; step < count; step++) {
    const couplet = deck[(start + step) % count]!;
    const shown = shownWords(couplet);
    for (const inSecondHemistich of [true, false]) {
      const words = candidates(inSecondHemistich ? couplet.m2 : couplet.m1);
      // A word that also stands in the open would give itself away.
      const hidden = words.filter(({ letters }) => shown.filter((other) => other === letters).length === 1);
      if (hidden.length === 0) continue;
      // Drawn from all the words first, so a day whose word is not repeated keeps its puzzle.
      let chosen = words[generator.below(words.length)]!;
      if (!hidden.includes(chosen)) chosen = hidden[generator.below(hidden.length)]!;
      return { couplet, word: chosen.word, letterCount: chosen.letterCount, inSecondHemistich, wordIndex: chosen.index };
    }
  }
  return undefined;
}
