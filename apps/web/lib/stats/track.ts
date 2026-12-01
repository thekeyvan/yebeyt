type Umami = { track: (name: string) => unknown };

/** Counts an event by name, with no data; does nothing where the tracker is not loaded (development, no website id, Do Not Track, a blocker). */
export function track(name: "fal-done" | "fal-share"): void {
  (window as { umami?: Umami }).umami?.track(name);
}
