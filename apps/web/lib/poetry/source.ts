// Where a poem or a category comes from: the bundled books on disk, or ganjoor-data at the commit poets.json pins.
// Fetched with `force-cache` (the cache handler keeps the last 500 in memory) and never revalidated (the commit never changes). A 404 is "not here" (null); any other failure throws,
// so Next shows its error page, which is never cached as a 404.
import { readData } from "../data";
import { allPoets, poetsFile } from "./catalog";
import type { BundledFile, Category, Poem } from "./models";
import { categoryFromRaw, poemFromRaw, type RawCategory, type RawPoem } from "./raw";
import { isValidPath } from "./reserved";

/** The folder of ganjoor-data to read; `GANJOOR_DATA_URL` replaces it (the tests serve fixtures from a local server). */
const dataBase = (): string => process.env.GANJOOR_DATA_URL ?? `https://raw.githubusercontent.com/ganjoor/ganjoor-data/${poetsFile().source.sha}`;

async function fetchRaw<T>(key: string): Promise<T | null> {
  const response = await fetch(`${dataBase()}/${key}`, { cache: "force-cache" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`ganjoor-data ${key}: ${response.status}`);
  return (await response.json()) as T;
}

const bundledRefs = () => allPoets().flatMap((poet) => poet.books).filter((book) => book.bundled);
const books = new Map<number, { file: BundledFile; poems: Map<string, Poem> }>();

function bundledBook(id: number) {
  let book = books.get(id);
  if (!book) {
    const file = readData<BundledFile>(`book-${id}.json`);
    book = { file, poems: new Map(file.poems.map((poem) => [poem.path, poem])) };
    books.set(id, book);
  }
  return book;
}

/** The bundled book a path is the root of or lies inside, if any. */
const bundledRef = (path: string) => bundledRefs().find((book) => path === book.path || path.startsWith(`${book.path}/`));

/** The paths of every poem and book of the bundled books (for `generateStaticParams` and the sitemap), read from disk. */
export function bundledPaths(): { sections: string[]; poems: string[] } {
  const refs = bundledRefs();
  return { sections: refs.map((ref) => ref.path), poems: refs.flatMap((ref) => bundledBook(ref.id).file.poems.map((poem) => poem.path)) };
}

/** A poem by path, or null when there is none. A path inside a bundled book is answered from the book alone, with no network. */
export async function loadPoem(path: string): Promise<Poem | null> {
  if (!isValidPath(path)) return null;
  const ref = bundledRef(path);
  if (ref) return bundledBook(ref.id).poems.get(path) ?? null;
  const raw = await fetchRaw<RawPoem>(`poets${path}.json`);
  return raw && poemFromRaw(raw);
}

/** A category by path, or null when there is none. */
export async function loadCategory(path: string): Promise<Category | null> {
  if (!isValidPath(path)) return null;
  const ref = bundledRef(path);
  if (ref) {
    if (ref.path !== path) return null;
    const { file } = bundledBook(ref.id);
    return { id: file.id, title: file.title, path: file.path, poems: file.poems.map(({ id, title, path: p }) => ({ id, title, path: p })), children: [] };
  }
  const raw = await fetchRaw<RawCategory>(`poets${path}/_cat.json`);
  return raw && categoryFromRaw(raw);
}

/** The first hemistich of a bundled poem, when the poem is in a bundled book. */
export const bundledFirst = (path: string): string | undefined => {
  const ref = bundledRef(path);
  return ref ? bundledBook(ref.id).poems.get(path)?.couplets[0]?.m1 : undefined;
};

export const hasBundledMeaning = (path: string): boolean => {
  const ref = bundledRef(path);
  return !!ref && !!bundledBook(ref.id).poems.get(path)?.couplets.some((c) => c.meaning);
};

/** What the bundled books alone say about a path: a poem or the book itself, nothing (inside a bundled book but not there), or "outside" them. */
export function bundledStatus(path: string): "found" | "missing" | "outside" {
  const ref = bundledRef(path);
  if (!ref) return "outside";
  return path === ref.path || bundledBook(ref.id).poems.has(path) ? "found" : "missing";
}
