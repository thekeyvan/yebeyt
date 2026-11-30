"use client";

import { makeResult, type FalResult } from "../../lib/fal/ghazal";
import { loadReadings } from "../../lib/fal/readings";
import { libraryData, useLoaded } from "../../lib/library/browser";
import { poetryStore } from "../../lib/poetry/browser";

/** The ghazal (bundled, so no network), its reading, and whether the index says it has a recitation (Fal/FalGhazal.swift, `FalResult.load`). */
async function load(path: string): Promise<FalResult> {
  const [store, { library, indexes }] = await Promise.all([poetryStore(), libraryData()]);
  const poem = await store.poem(path);
  const hafez = library.bookAt("/hafez");
  const recitations = hafez ? ((await indexes.index(hafez)).poem(path)?.recitations ?? 0) : 0;
  // The readings are optional: without them the card is left out.
  const readings = await loadReadings().catch(() => undefined);
  return makeResult(path, poem, readings?.get(path), recitations);
}

export const useFalResult = (path: string) => useLoaded(() => load(path), undefined, path);
