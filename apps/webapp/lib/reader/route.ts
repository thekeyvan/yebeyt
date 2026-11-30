/** How the reader shows the poem: one couplet at a time, or all of it. */
export type ReaderMode = "couplet" | "scroll";

/** Where the reader opens: a poem by Ganjoor path, and the state it starts in (Reader/ReaderRoute.swift). */
export type ReaderRoute = {
  path: string;
  /** 0-based. */
  couplet: number;
  mode: ReaderMode;
  /** The meaning card starts open. */
  meaning: boolean;
  /** The fal's couplet (0-based): marked «بیتِ فالت» in the whole-poem list, and the recitation starts from it. */
  highlight?: number;
  /** The recitation starts by itself, from `highlight` (the fal's «بشنو»). */
  listen?: true;
};

type Query = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/**
 * `/poem/hafez/ghazal/sh3?c=2&mode=scroll&meaning=1&fal=0&listen=1` → the route (`fal` and `listen` are the fal's whole-ghazal view); what is missing or unreadable is the start of the poem, in couplet mode,
 * no meaning. The segments are taken as Next gives them (decoded once): decoding again would turn `%252e%252e` into `..`. The path is
 * checked where it is used, by `isValidPath` in the store.
 */
export function parseRoute(segments: string[], query: Query): ReaderRoute {
  const couplet = Number(first(query.c));
  const fal = first(query.fal);
  const highlight = fal !== undefined && /^\d{1,4}$/.test(fal) ? Number(fal) : undefined;
  return {
    path: `/${segments.join("/")}`,
    couplet: Number.isInteger(couplet) && couplet > 0 ? couplet : 0,
    mode: first(query.mode) === "scroll" ? "scroll" : "couplet",
    meaning: first(query.meaning) === "1",
    ...(highlight === undefined ? {} : { highlight, ...(first(query.listen) === "1" ? { listen: true as const } : {}) }),
  };
}

/** The address of the reader at a couplet in a mode: what the address bar keeps, so a link reopens the same couplet. */
export function routeURL(path: string, couplet: number, mode: ReaderMode, fal?: { highlight: number; listen?: boolean }): string {
  return `/poem${path}?c=${couplet}${mode === "scroll" ? "&mode=scroll" : ""}${fal ? `&fal=${fal.highlight}${fal.listen ? "&listen=1" : ""}` : ""}`;
}
