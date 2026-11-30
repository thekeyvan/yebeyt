/** What the couplet picker's list says (Messages/CoupletPickerState.swift): nothing while something is still loading. */
export type PickerState = "loading" | "divanEmpty" | "notFound" | "failed" | "results";

export type PickerFacts = {
  /** The field has text. */
  searching: boolean;
  /** The divan's couplets have loaded, and how many there are. */
  divanLoaded: boolean;
  divanCount: number;
  /** The results on hand are those of the text in the field (the pause in typing and the books have both passed). */
  searched: boolean;
  foundCount: number;
  /** The books could not be read. */
  corpusFailed: boolean;
};

/** «دیوانت هنوز خالیه» comes only after the divan has loaded empty, and «چیزی پیدا نشد» only after a search has finished with no results. */
export function pickerState({ searching, divanLoaded, divanCount, searched, foundCount, corpusFailed }: PickerFacts): PickerState {
  if (!searching) {
    if (!divanLoaded) return "loading";
    return divanCount === 0 ? "divanEmpty" : "results";
  }
  if (corpusFailed) return "failed";
  if (!searched) return "loading";
  return foundCount === 0 ? "notFound" : "results";
}
