// The sitemaps: file 0 has the pages, every poet and every section we know; the next files have the poems we know without the network.
// Poems of books without an index file (and the deeper sections of the books the index lists by category only) are not listed here:
// a crawler finds them through the section pages, which link to every poem.
import { SITE_URL } from "../config";
import { allPoets, library, listedPoems } from "./catalog";
import { bundledPaths } from "./source";

/** The most addresses one sitemap file may hold (the protocol's limit). */
export const URLS_PER_FILE = 50_000;

const PAGES = ["/", "/en", "/poets", "/fal", "/games", "/privacy", "/terms", "/support", "/en/privacy", "/en/terms", "/en/support"];

const absolute = (path: string): string => `${SITE_URL}${path === "/" ? "" : path}`;

/** The pages, the poets and the sections, each once. */
function firstFile(): string[] {
  const sections = new Set<string>(bundledPaths().sections);
  const poets = allPoets().map((poet) => `/${poet.slug}`);
  for (const poet of allPoets()) for (const book of poet.books) sections.add(book.path);
  for (const book of library().books) {
    sections.add(book.path);
    for (const section of book.sections ?? []) sections.add(section.path);
  }
  for (const poet of poets) sections.delete(poet); // a poet's own book (e.g. /roodaki) is the poet page
  return [...PAGES, ...poets, ...[...sections].sort()];
}

/** Every poem the bundled books and the index files list, once each, in a fixed order. */
function poems(): string[] {
  return [...new Set([...bundledPaths().poems, ...listedPoems().all.map((row) => row.path)])].sort();
}

/** The ids of the sitemap files: 0, then one for every 50,000 poems. */
export const sitemapIds = (): number[] => Array.from({ length: 1 + Math.ceil(poems().length / URLS_PER_FILE) }, (_, id) => id);

/** The absolute addresses of file `id`. */
export function sitemapUrls(id: number): string[] {
  const paths = id === 0 ? firstFile() : poems().slice((id - 1) * URLS_PER_FILE, id * URLS_PER_FILE);
  return paths.map(absolute);
}
