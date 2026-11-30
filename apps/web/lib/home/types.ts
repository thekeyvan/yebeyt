export type DeckCouplet = {
  poem: string;
  index: number;
  m1: string;
  m2: string;
  meaning: string;
  ai?: boolean;
  poet: string;
};

export type LibraryPoet = { slug: string; name: string; color: string };
export type LibraryBook = { id: number; path: string; sections?: { id: number; path: string; count: number }[] };
export type Library = { poets: LibraryPoet[]; books: LibraryBook[] };
/** [id, category id, slug, first hemistich, couplet count, rhyme letters, recitations] */
export type IndexRow = [number, number, string, string, number, string, number];
