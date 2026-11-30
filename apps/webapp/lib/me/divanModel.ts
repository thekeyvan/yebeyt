import type { Poem } from "../poetry/models";
import type { DivanItem } from "../reader/divan";
import { shortTitle } from "../reader/text";
import type { DivanEntry } from "./divanLogic";

/** A kept couplet whose poem is not in the browser and can't be loaded now (no internet): it stays kept, and shows as a placeholder with the poet and the place until it comes. */
export type MissingDivanEntry = { key: string; path: string; poetSlug: string; keptAt: number };

/**
 * The kept couplets of the divan as entries (Me/Divan/DivanModel.swift): the text comes from the poems (bundled, or cached once read), so a couplet whose
 * poem can't be loaded is a `missing` placeholder (it stays kept).
 */
export class DivanModel {
  constructor(private readonly poem: (path: string) => Promise<Poem>) {}

  /** The entries for `items` (the kept ones, as `ReaderMarks.keptItems`), the newest first. */
  async load(items: readonly DivanItem[]): Promise<DivanEntry[]> {
    return (await this.loadAll(items)).entries;
  }

  /** The same, with the couplets whose poem could not be loaded as placeholders, newest first. */
  async loadAll(items: readonly DivanItem[]): Promise<{ entries: DivanEntry[]; missing: MissingDivanEntry[] }> {
    const poems = new Map<string, Poem | undefined>();
    const entries: DivanEntry[] = [];
    const missing: MissingDivanEntry[] = [];
    const newest = (a: { keptAt: number; key: string }, b: { keptAt: number; key: string }) => b.keptAt - a.keptAt || (a.key < b.key ? -1 : 1);
    for (const item of items) {
      const hash = item.key.lastIndexOf("#");
      const index = Number(item.key.slice(hash + 1));
      if (hash < 0 || !Number.isInteger(index)) continue;
      const path = item.key.slice(0, hash);
      if (!poems.has(path)) poems.set(path, await this.poem(path).catch(() => undefined));
      const poem = poems.get(path);
      const poetSlug = path.split("/").find((part) => part !== "") ?? "";
      if (!poem) {
        missing.push({ key: item.key, path, poetSlug, keptAt: item.keptAt ?? 0 });
        continue;
      }
      const couplet = poem.couplets[index];
      if (!couplet) continue;
      entries.push({ key: item.key, path, index, couplet, poetSlug, title: shortTitle(poem.title), keptAt: item.keptAt ?? 0 });
    }
    return { entries: entries.sort(newest), missing: missing.sort(newest) };
  }
}
