import type { BookIndex, IndexedPoem } from "./bookIndex";
import type { Library } from "./library";
import { mainSection, subtreeIds, type BookSection, type LibraryBook } from "./models";
import { sorted } from "./sectionList";

/** The poet's books: the one book with its sections, or the shelf of all of them (Library/PoetBooks.swift). */
export type PoetBooks = { kind: "book"; book: LibraryBook; sections: BookSection[] } | { kind: "shelf"; books: LibraryBook[] };

export function poetBooks(library: Library, slug: string): PoetBooks | undefined {
  const books = library.booksOf(slug);
  const only = books.length === 1 ? books[0] : undefined;
  if (only?.sections && only.sections.length > 1) return { kind: "book", book: only, sections: only.sections };
  return books.length > 0 ? { kind: "shelf", books } : undefined;
}

/** The poet's most read poems of their main section (`loadTop`): «پرخواننده‌ترین غزل‌ها». */
export type TopPoems = { heading: string; poems: IndexedPoem[] };

export function topPoems(library: Library, slug: string, index: BookIndex): TopPoems | undefined {
  const book = library.mainBook(slug);
  if (!book) return undefined;
  const section = mainSection(book);
  const ranked = sorted(index.poemsInAny(subtreeIds(section)), "popularity")
    .slice(0, 3)
    .filter((poem) => poem.recitations > 0);
  return { heading: `پرخواننده‌ترین ${section.unit}\u200Cها`, poems: ranked };
}
