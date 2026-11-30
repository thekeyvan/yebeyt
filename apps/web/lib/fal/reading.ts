import { cleanText } from "../poetry/text";
import type { Poem } from "../poetry/models";

/** Texts written by hand for a ghazal's fal (tools/ganjoor/curation.json `fal` of the app's fal; empty so far), by poem path. */
export const CURATED_READINGS: Readonly<Record<string, string>> = {};

export type FalReading = { reading: string; ai: boolean } | null;

/** «حافظ چی می‌گه؟»: the text written for the poem, else Ganjoor's meaning of the first couplet with its whitespace collapsed; null when there is neither. */
export function falReading(poem: Pick<Poem, "path" | "couplets">, curated: Readonly<Record<string, string>> = CURATED_READINGS): FalReading {
  const written = curated[poem.path]?.trim();
  if (written) return { reading: cleanText(written), ai: false };
  const first = poem.couplets[0];
  const meaning = first?.meaning ? cleanText(first.meaning) : "";
  return meaning ? { reading: meaning, ai: first?.ai === true } : null;
}
