/** «حافظ چی می‌گه؟»: the short reading of each ghazal of Hafez, from fal.json (made by tools/ganjoor/fal.py; copied into /data at build). A ghazal with no entry has no card. */
export type FalReadings = ReadonlyMap<string, string>;

export function parseReadings(file: unknown): FalReadings {
  const entries = file !== null && typeof file === "object" ? Object.entries(file) : [];
  return new Map(entries.filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

/** The reading up to its first full stop (the share card has room for one sentence). */
export function firstSentence(text: string): string {
  const match = /^[\s\S]*?[.؟!?](?=\s|$)/.exec(text);
  return match ? match[0] : text;
}

let loading: Promise<FalReadings> | undefined;

/** The readings, once (a failed load is tried again next time). */
export function loadReadings(): Promise<FalReadings> {
  loading ??= fetch("/data/fal.json")
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error("missing bundled file fal"))))
    .then(parseReadings)
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  return loading;
}
