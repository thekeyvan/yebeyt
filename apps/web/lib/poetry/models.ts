// The poetry models, as tools/ganjoor/build.py writes them into the bundled files. Mirrors apps/webapp/lib/poetry/models.ts
// (copied, not imported: the two apps do not share code), plus the shapes of library.json and the index files.

/** A book as poets.json lists it under a poet. `bundled` is true when the whole text is a bundled book-<id>.json. */
export type BookRef = { id: number; title: string; path: string; bundled?: boolean };

/** A poet of poets.json. Years are lunar Hijri. `nickname` is the short name, `name` the full one. */
export type Poet = { id: number; slug: string; nickname: string; name: string; bio: string; birthYear?: number; deathYear?: number; books: BookRef[] };

export type PoetsFile = { source: { repo: string; sha: string }; poets: Poet[] };

export type PoemRef = { id: number; title: string; path: string };

/** One couplet: two hemistichs, or for prose one line in `m1` with `m2` empty. */
export type Couplet = { m1: string; m2: string; meaning?: string; /** An AI wrote the meaning. */ ai?: true };

export type Poem = { id: number; title: string; path: string; summary?: string; summaryAi?: true; rhythm?: string; couplets: Couplet[] };

/** A category of Ganjoor (a book or a section) with the poems and the sub-categories directly in it. */
export type Category = { id: number; title: string; path: string; poems: PoemRef[]; children: { title: string; path: string }[] };

/** A bundled book file: the category's own fields and the full text of every poem. */
export type BundledFile = { id: number; title: string; path: string; poems: Poem[] };

/** A poet of library.json (the 48 poets the site shows with a picture or a colour). */
export type LibraryPoet = { slug: string; name: string; tag: string; city: string; century: string; color: string };

/** A section of a library book; sections nest (up to three levels in the data). */
export type LibrarySection = { id: number; title: string; path: string; count: number; unit: string; sections?: LibrarySection[] };

export type LibraryBook = {
  id: number;
  path: string;
  title: string;
  poet: string;
  color: string;
  blurb: string;
  count: number;
  unit: string;
  /** True when Ganjoor has recitations of the book. */
  recited?: boolean;
  sections?: LibrarySection[];
  /** Poems that sit directly in the book beside its sections. */
  poems?: PoemRef[];
};

export type LibraryFile = { poets: LibraryPoet[]; books: LibraryBook[] };

/** [poem id, category id, slug, first hemistich, couplet count, rhyme letters, recitations] */
export type IndexRow = [number, number, string, string, number, string, number];
