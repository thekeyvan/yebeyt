// Structured data of the poet and poem pages (schema.org). Birth and death years are lunar Hijri years, which a schema.org date cannot hold, so the Person has none.
import { SITE_URL } from "../config";
import type { Crumb, PoemView, PoetView } from "./pages";
import { cleanText, shortTitle } from "./text";

const CONTEXT = "https://schema.org";
export const ganjoorPage = (path: string): string => `https://ganjoor.net${path}`;

/** `crumbs` as a BreadcrumbList; the last one (the page itself) has `current` as its address. */
export function breadcrumbs(crumbs: readonly Crumb[], current: string) {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, i) => ({ "@type": "ListItem", position: i + 1, name: crumb.name, item: `${SITE_URL}${crumb.href ?? current}` })),
  };
}

export function personJsonLd(view: PoetView) {
  const { poet } = view;
  return { "@context": CONTEXT, "@type": "Person", name: poet.nickname, alternateName: poet.name, url: `${SITE_URL}/${poet.slug}`, sameAs: [ganjoorPage(`/${poet.slug}`)] };
}

export function poemJsonLd(view: PoemView) {
  const { poem, poet, parent } = view;
  const first = poem.couplets[0];
  const name = `${shortTitle(poem.title)} ${poet.nickname}`;
  const url = `${SITE_URL}${poem.path}`;
  return [
    {
      "@context": CONTEXT,
      "@type": "CreativeWork",
      name,
      genre: view.genre,
      author: { "@type": "Person", name: poet.nickname, url: `${SITE_URL}/${poet.slug}` },
      isPartOf: { "@type": "CreativeWork", name: `${parent.title} ${poet.nickname}`, url: `${SITE_URL}${parent.path}` },
      inLanguage: "fa",
      ...(first ? { text: [first.m1, first.m2].filter(Boolean).map(cleanText).join("\n") } : {}),
      url,
    },
    ...(view.recited ? [{ "@context": CONTEXT, "@type": "AudioObject", name: `خوانش ${shortTitle(poem.title)}`, inLanguage: "fa", url: ganjoorPage(poem.path) }] : []),
  ];
}
