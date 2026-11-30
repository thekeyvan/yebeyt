import { TehranDay } from "../games/tehranDay";
import { readJSON, Store, writeJSON, type KeyValueStorage } from "../reader/store";

/** One fal: the Tehran day it was taken («2026-11-23») and the ghazal it gave. The wish is never typed, so it is never stored. */
export type FalEntry = { date: string; poemPath: string };

/** Where the history is kept in localStorage. It is device data like the divan on the phone: not synced, not the account's, so signing out leaves it. */
export const historyKey = "fal.history";

/** How many past fals are kept: the newest. */
export const historyLimit = 100;

const isEntry = (value: unknown): value is FalEntry => typeof value === "object" && value !== null && typeof (value as FalEntry).date === "string" && typeof (value as FalEntry).poemPath === "string";

function load(storage: KeyValueStorage): readonly FalEntry[] {
  const saved = readJSON(storage, historyKey);
  return Array.isArray(saved) ? saved.filter(isEntry).map(({ date, poemPath }) => ({ date, poemPath })) : [];
}

/** «فال‌های من»: the past fals of this browser, newest first (Fal/FalHistory.swift). */
export class FalHistory extends Store<readonly FalEntry[]> {
  constructor(private readonly storage: KeyValueStorage) {
    super(load(storage));
  }

  /** A fal was taken: it goes first. The same ghazal again on the same day is one entry. */
  add(poemPath: string, day: TehranDay): void {
    const date = day.key;
    this.save([{ date, poemPath }, ...this.snapshot().filter((entry) => entry.date !== date || entry.poemPath !== poemPath)].slice(0, historyLimit));
  }

  /** `sessionStorage.beytSeedFals = "<n>"` in a debug build: `count` past fals on different days ending today, for the tests and screenshots. */
  seed(count: number, paths: readonly string[], today: TehranDay): void {
    if (paths.length === 0) return;
    this.save(Array.from({ length: count }, (_, index) => ({ date: new TehranDay(today.number - index * 2).key, poemPath: paths[index % paths.length]! })));
  }

  private save(entries: readonly FalEntry[]): void {
    writeJSON(this.storage, historyKey, entries);
    this.set(entries);
  }
}

/** The ghazals `beytSeedFals` makes its past fals of, newest first. */
export const sampleFalPaths = [255, 184, 4, 104, 7, 90, 301, 12].map((number) => `/hafez/ghazal/sh${number}`);
