// The view models of the poet, section and poem pages: what each page shows, worked out from the data. Server only.
import { cache } from "react";
import { persianNumber } from "../persian";
import { deckCount, library, libraryBooksOf, libraryPoet, listedPoems, mostRead, poetBySlug, sectionInfo, type Listed } from "./catalog";
import type { Category, LibraryBook, LibraryPoet, Poem, Poet } from "./models";
import { isValidPath } from "./reserved";
import { bundledFirst, hasBundledMeaning, loadCategory, loadPoem } from "./source";
import { cleanText, countOf, shortTitle } from "./text";

export type Row = { path: string; label: string; first?: string; recited: boolean; meaning: boolean };
export type Crumb = { name: string; href?: string };

const COLORS = ["lapis", "fire", "green", "magenta", "amber", "ink"];
/** The poet's colour: the library's, or one of the six by the poet's id. */
export const colorOf = (poet: Poet, lib?: LibraryPoet): string => lib?.color ?? COLORS[poet.id % COLORS.length]!;

/** The deck needs this many couplets of a poet for «بازی با بیت‌های …» to be offered. */
export const MIN_GAME_COUPLETS = 10;

function rowOf(ref: { path: string; title: string }): Row {
  const listed = listedPoems().byPath.get(ref.path);
  return { path: ref.path, label: shortTitle(ref.title), first: listed?.first ?? bundledFirst(ref.path), recited: (listed?.recitations ?? 0) > 0, meaning: hasBundledMeaning(ref.path) };
}

/** «غزل» from «غزل شمارهٔ ۳»; the section's unit when the title has no number. */
export const genreOf = (title: string, unit = "شعر"): string => title.match(/^(.+?) شمارهٔ/)?.[1] ?? unit;

// ---- the poet page ----

export type BookCard = { path: string; title: string; blurb: string; color: string; chips: { path: string; title: string; count?: string }[] };

export type PoetView = {
  poet: Poet;
  lib?: LibraryPoet;
  color: string;
  isHafez: boolean;
  books: BookCard[];
  /** Books of poets.json the cards above do not cover. */
  moreChips: { path: string; title: string }[];
  popular?: { genre: string; rows: Row[]; all?: { path: string; label: string } };
  game: boolean;
  others: LibraryPoet[];
  /** What the poet's books have: meanings (a bundled book has them) and recitations (the library says). */
  offer: { meaning: boolean; recited: boolean };
  /** Poems that sit directly under the poet, beside the books. */
  loose: { path: string; title: string }[];
};

function bookCard(book: LibraryBook): BookCard {
  return {
    path: book.path,
    title: book.title,
    blurb: book.blurb,
    color: book.color,
    chips: (book.sections ?? []).map((s) => ({ path: s.path, title: s.title, count: countOf(s.count, s.unit) })),
  };
}

/** The poems directly under the poet (Hafez's masnavi, saghiname and preface): the library's own list, titled; else what the index lists there. */
function looseOf(slug: string): { path: string; title: string }[] {
  const root = libraryBooksOf(slug).find((b) => b.path === `/${slug}`);
  if (root?.poems?.length) return root.poems.map(({ path, title }) => ({ path, title: cleanText(title) }));
  return (listedPoems().byPoet.get(slug) ?? []).filter((row) => row.catPath === `/${slug}`).map((row) => ({ path: row.path, title: cleanText(row.first) }));
}

/** The poets after this one in the library's order (wrapping round), six of them. */
function neighbours(slug: string): LibraryPoet[] {
  const poets = library().poets;
  const at = poets.findIndex((p) => p.slug === slug);
  const rest = at < 0 ? poets : [...poets.slice(at + 1), ...poets.slice(0, at)];
  return rest.slice(0, 6);
}

export const getPoet = cache((slug: string): PoetView | null => {
  const poet = poetBySlug(slug);
  if (!poet) return null;
  const lib = libraryPoet(slug);
  const books = libraryBooksOf(slug).map(bookCard);
  const covered = new Set(books.flatMap((b) => [b.path, ...b.chips.map((c) => c.path)]));
  const top = mostRead(listedPoems().byPoet.get(slug) ?? []).slice(0, 10);
  return {
    poet,
    lib,
    color: colorOf(poet, lib),
    isHafez: slug === "hafez",
    books,
    moreChips: poet.books.filter((b) => !covered.has(b.path)).map((b) => ({ path: b.path, title: b.title })),
    popular: top.length ? { genre: mostCommonUnit(top), rows: top.map((row) => popularRow(row)), all: allLink(top[0]!.catPath) } : undefined,
    game: deckCount(slug) >= MIN_GAME_COUPLETS,
    others: neighbours(slug),
    offer: { meaning: poet.books.some((b) => b.bundled), recited: libraryBooksOf(slug).some((b) => b.recited) },
    loose: looseOf(slug),
  };
});

/** «همه‌ی ۴۹۵ غزل» to the section the most-read poem is in, when the library knows its size. */
function allLink(catPath: string): { path: string; label: string } | undefined {
  const info = sectionInfo(catPath);
  return info?.count ? { path: catPath, label: `همه‌ی ${countOf(info.count, info.unit ?? "شعر")}` } : undefined;
}

const unitOfListed = (row: Listed): string => sectionInfo(row.catPath)?.unit ?? "شعر";

function mostCommonUnit(rows: Listed[]): string {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(unitOfListed(row), (counts.get(unitOfListed(row)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]![0];
}

function popularRow(row: Listed): Row {
  const number = row.path.match(/\/sh(\d+)$/)?.[1];
  return { path: row.path, label: number ? `${unitOfListed(row)} ${persianNumber(Number(number))}` : cleanText(row.first), first: number ? row.first : undefined, recited: row.recitations > 0, meaning: hasBundledMeaning(row.path) };
}

// ---- sections and poems ----

export type SectionView = {
  kind: "section";
  poet: Poet;
  path: string;
  /** «غزلیات حافظ». */
  title: string;
  unit: string;
  count: number;
  children: { title: string; path: string }[];
  rows: Row[];
  crumbs: Crumb[];
};

export type PoemView = {
  kind: "poem";
  poet: Poet;
  poem: Poem;
  parent: { path: string; title: string; unit: string };
  genre: string;
  crumbs: Crumb[];
  prev?: Row;
  next?: Row;
  related: Row[];
  relatedLabel: string;
  recited: boolean;
};

/** Titles of the categories above a path, below the poet: the library's, else Ganjoor's. */
async function ancestors(path: string): Promise<Crumb[]> {
  const parts = path.split("/").slice(1, -1);
  const crumbs: Crumb[] = [];
  for (let i = 2; i <= parts.length; i++) {
    const upTo = `/${parts.slice(0, i).join("/")}`;
    const title = sectionInfo(upTo)?.title ?? (await loadCategory(upTo))?.title;
    if (title) crumbs.push({ name: title, href: upTo });
  }
  return crumbs;
}

const poetCrumbs = (poet: Poet): Crumb[] => [{ name: "یه بیت", href: "/" }, { name: "شاعرها", href: "/poets" }, { name: poet.nickname, href: `/${poet.slug}` }];

/** Where a path is the section or the poem; null when Ganjoor has neither. Throws when ganjoor-data cannot be reached. */
export const getEntry = cache(async (path: string): Promise<SectionView | PoemView | null> => {
  if (!isValidPath(path)) return null;
  const poet = poetBySlug(path.split("/")[1]!);
  if (!poet || path === `/${poet.slug}`) return null;
  const known = sectionInfo(path) !== undefined;
  const poem = known ? null : await loadPoem(path);
  if (poem) return poemView(poet, path, poem);
  const category = await loadCategory(path);
  return category ? sectionView(poet, path, category) : null;
});

async function sectionView(poet: Poet, path: string, category: Category): Promise<SectionView> {
  const info = sectionInfo(path);
  const unit = info?.unit ?? "شعر";
  const name = info?.title ?? category.title;
  return {
    kind: "section",
    poet,
    path,
    title: `${name} ${poet.nickname}`,
    unit,
    count: category.poems.length,
    children: category.children,
    rows: category.poems.map(rowOf),
    crumbs: [...poetCrumbs(poet), ...(await ancestors(path)), { name }],
  };
}

async function poemView(poet: Poet, path: string, poem: Poem): Promise<PoemView> {
  const parentPath = path.slice(0, path.lastIndexOf("/"));
  const category = await loadCategory(parentPath);
  const info = sectionInfo(parentPath);
  const parent = { path: parentPath, title: info?.title ?? category?.title ?? poet.nickname, unit: info?.unit ?? "شعر" };
  const siblings = category?.poems ?? [];
  const at = siblings.findIndex((p) => p.path === path);
  const genre = genreOf(poem.title, parent.unit);
  const others = siblings.filter((p) => p.path !== path);
  const listed = listedPoems().byPath;
  const ranked = others.some((p) => listed.has(p.path)) ? mostRead(others.flatMap((p) => listed.get(p.path) ?? [])).slice(0, 8).map((l) => siblings.find((p) => p.path === l.path)!) : others.slice(0, 8);
  return {
    kind: "poem",
    poet,
    poem,
    parent,
    genre,
    crumbs: [...poetCrumbs(poet), ...(await ancestors(path)), { name: shortTitle(poem.title) }],
    prev: at > 0 ? rowOf(siblings[at - 1]!) : undefined,
    next: at >= 0 && at < siblings.length - 1 ? rowOf(siblings[at + 1]!) : undefined,
    related: ranked.map(rowOf),
    relatedLabel: `${genre}‌های دیگه‌ی ${poet.nickname}`,
    recited: (listed.get(path)?.recitations ?? 0) > 0,
  };
}
