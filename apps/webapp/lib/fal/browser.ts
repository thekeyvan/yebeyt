"use client";

import { useSyncExternalStore } from "react";
import { devPagesEnabled } from "../dev";
import { tehranNow } from "../games/debug";
import { TehranDay } from "../games/tehranDay";
import { seedFals } from "./debug";
import { FalHistory, sampleFalPaths } from "./history";

let history: FalHistory | undefined;

/** The past fals of this browser, in localStorage (made when first asked for, in the browser only). A debug build can be told to keep some first (`sessionStorage.beytSeedFals`). */
export function falHistory(): FalHistory {
  if (!history) {
    history = new FalHistory(localStorage);
    const count = devPagesEnabled() ? seedFals() : undefined;
    if (count !== undefined) history.seed(count, sampleFalPaths, TehranDay.of(tehranNow()));
  }
  return history;
}

/** The history; the component draws again when it changes. */
export function useFalHistory(): { history: FalHistory; entries: ReturnType<FalHistory["snapshot"]> } {
  const store = falHistory();
  const entries = useSyncExternalStore(store.subscribe, store.snapshot, () => []);
  return { history: store, entries };
}
