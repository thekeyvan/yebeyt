/**
 * The first segments of an address that are not poets: the pages of the site and what lives at its root. A poet's slug must never be one of these
 * (test/reserved.test.ts checks poets.json, every top-level folder of app/(fa) and public/, and that none is missing here).
 */
export const RESERVED_SEGMENTS: readonly string[] = [
  "fal",
  "games",
  "poets",
  "c",
  "i",
  "g",
  "en",
  "privacy",
  "terms",
  "support",
  ".well-known",
  "api",
  "og",
  "sitemap",
  "sitemap.xml",
  "sitemap-index.xml",
  "robots.txt",
  "shots",
  "fonts",
  "icon.png",
  "_next",
];

export const isReserved = (segment: string): boolean => RESERVED_SEGMENTS.includes(segment);

/** Paths look like `/poet/book/poem`, each part only letters, digits, «_» and «-» (every Ganjoor slug is). Nothing else gets into a fetch address. */
export const isValidPath = (path: string): boolean => /^(\/[A-Za-z0-9_-]+)+$/.test(path);
