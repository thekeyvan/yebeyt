// The sitemaps: file 0 has the pages, every poet and every section we know; the next files have the poems we know without the network.
// Poems of books without an index file are not listed here: a crawler finds them through the section pages, which link to every poem.
import type { MetadataRoute } from "next";
import { SITE_URL } from "../config";
import { allPoets, allSections, library, listedPoems } from "./catalog";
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
    for (const section of allSections(book)) sections.add(section.path);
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
export const sitemapUrls = (id: number): string[] => sitemapEntries(id).map((entry) => entry.url);

/** The pages that exist in both languages: the Persian address and its English twin. */
const TWINS: Record<string, [string, string]> = Object.fromEntries(
  [["/", "/en"], ["/privacy", "/en/privacy"], ["/terms", "/en/terms"], ["/support", "/en/support"]].flatMap(([fa, en]) => [[fa!, [fa!, en!]], [en!, [fa!, en!]]]),
);

/** The entries of file `id`: the addresses, and for a page with an English twin both languages (`alternates`). */
export function sitemapEntries(id: number): MetadataRoute.Sitemap {
  const paths = id === 0 ? firstFile() : poems().slice((id - 1) * URLS_PER_FILE, id * URLS_PER_FILE);
  return paths.map((path) => {
    const twins = TWINS[path];
    return twins ? { url: absolute(path), alternates: { languages: { fa: absolute(twins[0]!), en: absolute(twins[1]!) } } } : { url: absolute(path) };
  });
}
