import { normalize } from "./normalize";

/** Edits allowed for a query of five letters or more; a shorter one is allowed one, or nearly anything would match (Search/SearchSuggestion.swift). */
export const maxEdits = 2;

const squeezed = (text: string): string[] => [...normalize(text).replaceAll(" ", "")];

/** The Levenshtein distance: the fewest inserted, removed or changed letters from one text to the other. */
export function distance(a: readonly string[], b: readonly string[]): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  a.forEach((x, i) => {
    const row = [i + 1];
    b.forEach((y, j) => row.push(Math.min((previous[j + 1] ?? 0) + 1, (row[j] ?? 0) + 1, (previous[j] ?? 0) + (x === y ? 0 : 1))));
    previous = row;
  });
  return previous[b.length] ?? 0;
}

/** The forms of a name a query is compared with: all of it, each of its words, and its first `length` letters. */
function candidates(name: string, length: number): string[][] {
  const words = normalize(name).split(" ").filter(Boolean);
  const whole = words.join("");
  const forms = [whole, ...words.filter((word) => [...word].length >= 3)];
  if ([...whole].length > length) forms.push([...whole].slice(0, length).join(""));
  return forms.map((form) => [...form]);
}

/**
 * «شاید منظورت … بود؟»: the name closest to `query` (normalised, spaces ignored) when it is within the allowed edits of the whole name, of one of its words, or of its
 * start (a name typed up to a slip); the first of equals. Undefined when nothing is close.
 */
export function closestName(query: string, names: readonly string[]): string | undefined {
  const wanted = squeezed(query);
  if (wanted.length < 3) return undefined;
  const allowed = wanted.length < 5 ? 1 : maxEdits;
  let best: { name: string; edits: number } | undefined;
  for (const name of names) {
    const edits = Math.min(...candidates(name, wanted.length).map((form) => distance(wanted, form)));
    if (edits <= allowed && edits < (best?.edits ?? Infinity)) best = { name, edits };
  }
  return best?.name;
}
