// What the bundled files say about poets, books, sections and the poems listed in the index files. Server only; read once.
import { readData } from "../data";
import type { IndexRow, LibraryBook, LibraryFile, LibraryPoet, LibrarySection, Poet, PoetsFile } from "./models";

export const poetsFile = (): PoetsFile => readData<PoetsFile>("poets.json");
export const allPoets = (): Poet[] => poetsFile().poets;
export const library = (): LibraryFile => readData<LibraryFile>("library.json");

const bySlug = new Map<string, Poet>();
export function poetBySlug(slug: string): Poet | undefined {
  if (bySlug.size === 0) for (const poet of allPoets()) bySlug.set(poet.slug, poet);
  return bySlug.get(slug);
}

export const libraryPoet = (slug: string): LibraryPoet | undefined => library().poets.find((p) => p.slug === slug);
export const libraryBooksOf = (slug: string): LibraryBook[] => library().books.filter((b) => b.poet === slug);

/** Every section of a book at every depth. */
export const allSections = (book: { sections?: LibrarySection[] }): LibrarySection[] => (book.sections ?? []).flatMap((s) => [s, ...allSections(s)]);

export type SectionInfo = { title: string; count?: number; unit?: string };

let infos: Map<string, SectionInfo> | undefined;
/** Title (and count and unit where the library has them) of every book and section we know by path: poets.json's books, then the library's books and their sections. */
export function sectionInfo(path: string): SectionInfo | undefined {
  if (!infos) {
    infos = new Map();
    for (const poet of allPoets()) for (const book of poet.books) infos.set(book.path, { title: book.title });
    for (const book of library().books) {
      infos.set(book.path, { title: book.title, count: book.count, unit: book.unit });
      for (const s of allSections(book)) infos.set(s.path, { title: s.title, count: s.count, unit: s.unit });
    }
  }
  return infos.get(path);
}

/** A poem the index files list: enough for a row, for the most-read lists and for the sitemap, with no network. */
export type Listed = { id: number; path: string; first: string; couplets: number; recitations: number; catPath: string };

let listed: { all: Listed[]; byPath: Map<string, Listed>; byPoet: Map<string, Listed[]> } | undefined;

function readIndex(bookId: number): IndexRow[] {
  try {
    return readData<{ poems: IndexRow[] }>(`index-${bookId}.json`).poems;
  } catch {
    return []; // a library book without an index file
  }
}

/**
 * Every poem of every index file. A row has its category's id, and the path comes from the library's books and sections, so a row whose category
 * is not in the library at all is left out.
 */
export function listedPoems() {
  if (!listed) {
    const all: Listed[] = [];
    for (const book of library().books) {
      const catPaths = new Map<number, string>([[book.id, book.path], ...allSections(book).map((s) => [s.id, s.path] as const)]);
      for (const [id, cat, slug, first, couplets, , recitations] of readIndex(book.id)) {
        const catPath = catPaths.get(cat);
        if (catPath) all.push({ id, path: `${catPath}/${slug}`, first, couplets, recitations, catPath });
      }
    }
    const byPath = new Map(all.map((row) => [row.path, row]));
    const byPoet = new Map<string, Listed[]>();
    for (const row of all) {
      const slug = row.path.split("/")[1]!;
      byPoet.set(slug, [...(byPoet.get(slug) ?? []), row]);
    }
    listed = { all, byPath, byPoet };
  }
  return listed;
}

/** The poems with the most recitations first; the lower address first among equals (so the order never changes between builds). */
export const mostRead = (rows: readonly Listed[]): Listed[] => [...rows].sort((a, b) => b.recitations - a.recitations || a.path.localeCompare(b.path, "en", { numeric: true }));

/** Poets of the deck (games.json): how many couplets each has. */
export function deckCount(slug: string): number {
  return readData<{ poet: string }[]>("games.json").filter((c) => c.poet === slug).length;
}
