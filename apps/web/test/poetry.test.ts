import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readData } from "../lib/data";
import { allPoets, library, listedPoems, mostRead } from "../lib/poetry/catalog";
import { breadcrumbs, personJsonLd, poemJsonLd } from "../lib/poetry/jsonld";
import type { BundledFile, Poem } from "../lib/poetry/models";
import { mayExist } from "../lib/poetry/exists";
import { getEntry, getPoet, type PoemView, type SectionView } from "../lib/poetry/pages";
import { RESERVED_SEGMENTS, isReserved, isValidPath } from "../lib/poetry/reserved";
import {
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  TITLE_MAX,
  poemDescription,
  poemMetadata,
  poemTitle,
  poetDescription,
  poetTitle,
  sectionDescription,
  sectionTitle,
} from "../lib/poetry/seo";
import { URLS_PER_FILE, sitemapEntries, sitemapIds } from "../lib/poetry/sitemap";
import { bundledPaths, loadCategory, loadPoem } from "../lib/poetry/source";
import { cutWords, plainRhythm, shortTitle, stripMarks } from "../lib/poetry/text";

const sample: Poem[] = [...readData<BundledFile>("book-24.json").poems.slice(0, 100), ...readData<BundledFile>("book-31.json").poems.slice(0, 100)];
const titleOf = (poem: Poem) => (poem.path.startsWith("/hafez") ? "حافظ" : "خیام");
const text = (metadata: { title?: unknown }) => (metadata.title as { absolute: string }).absolute;

describe("short titles and cutting", () => {
  it("drops «شمارهٔ»", () => {
    expect(shortTitle("غزل شمارهٔ ۳")).toBe("غزل ۳");
    expect(shortTitle("دوبیتی شمارهٔ ۱۲")).toBe("دوبیتی ۱۲");
    expect(shortTitle("ساقی‌نامه")).toBe("ساقی‌نامه");
  });

  it("strips vowel marks and cuts at a word boundary", () => {
    expect(stripMarks("اگر آن تُرکِ شیرازی")).toBe("اگر آن ترک شیرازی");
    expect(cutWords("اگر آن ترک شیرازی", 12)).toBe("اگر آن ترک");
    expect(cutWords("کوتاه", 20)).toBe("کوتاه");
    expect(cutWords("درازدرازدراز بیت", 5)).toBe("");
  });

  it("takes the parenthesis off a rhythm", () => {
    expect(plainRhythm("مفاعیلن مفاعیلن مفاعیلن مفاعیلن (هزج مثمن سالم)")).toBe("مفاعیلن مفاعیلن مفاعیلن مفاعیلن");
    expect(plainRhythm("فعولن فعولن")).toBe("فعولن فعولن");
  });
});

describe("titles and descriptions of 200 poems", () => {
  const offer = (poem: Poem) => ({ meaning: poem.couplets.some((c) => c.meaning), recited: (listedPoems().byPath.get(poem.path)?.recitations ?? 0) > 0 });
  const titles = sample.map((poem) => poemTitle(shortTitle(poem.title), titleOf(poem), poem.couplets[0]!.m1, offer(poem)));
  const descriptions = sample.map((poem) => poemDescription(shortTitle(poem.title), titleOf(poem), poem.couplets[0]!, offer(poem)));

  it("has a unique title under 60 characters for each", () => {
    expect(new Set(titles).size).toBe(200);
    for (const title of titles) expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
  });

  it("has a unique description of 120 to 155 characters for each", () => {
    expect(new Set(descriptions).size).toBe(200);
    for (const d of descriptions) {
      expect(d.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
      expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
  });

  it("matches the SiteSEO row for /hafez/ghazal/sh3", () => {
    const sh3 = sample.find((p) => p.path === "/hafez/ghazal/sh3")!;
    expect(poemTitle(shortTitle(sh3.title), "حافظ", sh3.couplets[0]!.m1)).toBe("غزل ۳ حافظ: اگر آن ترک شیرازی… با معنی");
  });

  it("ends the description with the promise of meanings and a recitation", () => {
    expect(descriptions[2]).toMatch(/معنی بیت به بیت و خوانش/);
  });

  it("promises only what the poem has", () => {
    const couplet = { m1: "اگر آن ترک شیرازی به دست آرد دل ما را اگر آن ترک شیرازی به دست آرد دل ما را", m2: "به خال هندویش بخشم سمرقند و بخارا را" };
    expect(poemDescription("غزل ۳", "حافظ", couplet, { meaning: true, recited: false })).toMatch(/، با معنی بیت به بیت\.$/);
    expect(poemDescription("غزل ۳", "حافظ", couplet, { meaning: false, recited: true })).toMatch(/، با خوانش\.$/);
    expect(poemDescription("غزل ۳", "حافظ", couplet, { meaning: false, recited: false })).toMatch(/، با متن کامل\.$/);
    expect(poemTitle("غزل ۳", "حافظ", couplet.m1, { meaning: false })).toBe("غزل ۳ حافظ: اگر آن ترک شیرازی… متن کامل");
    for (const offer of [{ meaning: false, recited: false }, { meaning: false, recited: true }, { meaning: true, recited: false }]) {
      const d = poemDescription("رباعی ۳", "خیام", { m1: "قرآن که مهین کلام", m2: "گه‌گاه نه بر دوام" }, offer);
      expect(d.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
      expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
  });

  it("keeps a long short title and poet under 60 characters", () => {
    const long = "داستان رستم و اسفندیار شمارهٔ ۱۲۳ بخش بلند";
    for (const poet of ["فردوسی", "مولانا جلال‌الدین محمد بلخی رومی"]) {
      for (const meaning of [true, false]) {
        const title = poemTitle(shortTitle(long), poet, "چنین گفت رستم به اسفندیار که ای نامور", { meaning });
        expect(title.length, title).toBeLessThanOrEqual(TITLE_MAX);
        expect(title).toContain(poet.slice(0, 6));
      }
    }
    // A head of about 50 characters with spaces, and the Masnavi's first hemistich: no room is left, and the title still reads and fits.
    const masnavi = poemTitle("بخش ۱ نی‌نامه شمارهٔ", "مولانا جلال‌الدین محمد", "بشنو این نی چون شکایت می‌کند", { meaning: true });
    expect(masnavi.length, masnavi).toBeLessThanOrEqual(TITLE_MAX);
    expect(masnavi).not.toMatch(/:\s*…|:\s*$/);
    const wide = poemTitle("بخش نخست از دفتر یکم مثنوی", "مولانا جلال‌الدین محمد بلخی", "بشنو این نی چون شکایت می‌کند", { meaning: false });
    expect(wide.length, wide).toBeLessThanOrEqual(TITLE_MAX);
    expect(cutWords("بشنو این نی", -3)).toBe("");
    expect(cutWords("بشنو این نی", 0)).toBe("");
    const huge = poemTitle("الف".repeat(80), "ب".repeat(20), "بیت", { meaning: true });
    expect(huge.length).toBeLessThanOrEqual(TITLE_MAX);
  });
});

describe("the poet and section pages", () => {
  it("has the SiteSEO titles of /hafez and /hafez/ghazal", async () => {
    expect(poetTitle(getPoet("hafez")!)).toBe("دیوان حافظ: غزلیات با معنی و خوانش · یه بیت");
    const section = (await getEntry("/hafez/ghazal")) as SectionView;
    expect(section.kind).toBe("section");
    expect(sectionTitle(section)).toBe("غزلیات حافظ: همه‌ی ۴۹۵ غزل · یه بیت");
    expect(section.rows).toHaveLength(495);
    expect(section.title).toBe("غزلیات حافظ");
  });

  it("has a description of 120 to 155 characters for every poet and for a section", async () => {
    for (const poet of allPoets()) {
      const d = poetDescription(getPoet(poet.slug)!);
      expect(d.length, poet.slug).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
      expect(d.length, poet.slug).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
    const d = sectionDescription((await getEntry("/hafez/ghazal")) as SectionView);
    expect(d.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });

  it("gives a poet of the library its books, chips and most-read poems; Hafez's one card holds the sections", () => {
    const hafez = getPoet("hafez")!;
    expect(hafez.books).toHaveLength(1);
    expect(hafez.books[0]!.title).toBe("دیوان حافظ");
    expect(hafez.books[0]!.chips.map((c) => c.title)).toEqual(["غزلیات", "قطعات", "رباعیات", "قصاید", "اشعار منتسب"]);
    expect(hafez.moreChips).toEqual([]);
    expect(hafez.popular!.rows).toHaveLength(10);
    expect(hafez.popular!.genre).toBe("غزل");
    expect(hafez.popular!.rows[0]!.label).toMatch(/^غزل [۰-۹]+$/);
    expect(hafez.game).toBe(true);
    expect(hafez.others).toHaveLength(6);
    expect(hafez.others.map((p) => p.slug)).not.toContain("hafez");
  });

  it("promises meanings and recitations only where the poet's books have them", () => {
    expect(getPoet("hafez")!.offer).toEqual({ meaning: true, recited: true });
    const saadi = getPoet("saadi")!;
    expect(saadi.offer.meaning).toBe(false);
    expect(poetTitle(saadi)).not.toContain("معنی");
    expect(poetDescription(saadi)).not.toContain("معنی بیت به بیت");
    const other = allPoets().find((p) => !library().poets.some((l) => l.slug === p.slug))!;
    expect(poetTitle(getPoet(other.slug)!)).toMatch(/با متن کامل · یه بیت$/);
  });

  it("links the poems that sit directly under a poet", () => {
    expect(getPoet("hafez")!.loose.map((p) => p.path)).toEqual(["/hafez/masnavi", "/hafez/saghiname", "/hafez/dibache"]);
    expect(getPoet("hafez")!.loose[1]!.title).toBe("ساقی‌نامه");
  });

  it("lists the most-read poems of poets whose sections nest (Rudaki, Bahar, Iraj, Onsori, Khajoo, Jami)", () => {
    for (const slug of ["roodaki", "bahar", "iraj", "onsori", "khajoo", "jami"]) expect(getPoet(slug)!.popular?.rows.length, slug).toBeGreaterThan(0);
  });

  it("gives a poet outside the library only Ganjoor's books as chips and no popular list", () => {
    const library_ = new Set(library().poets.map((p) => p.slug));
    const slug = allPoets().find((p) => !library_.has(p.slug) && p.books.length > 0)!.slug;
    const view = getPoet(slug)!;
    expect(view.lib).toBeUndefined();
    expect(view.books).toEqual([]);
    expect(view.moreChips.length).toBeGreaterThan(0);
    expect(getPoet("nobody")).toBeNull();
  });
});

describe("a poem", () => {
  it("has its previous, next and related poems", async () => {
    const view = (await getEntry("/hafez/ghazal/sh3")) as PoemView;
    expect(view.kind).toBe("poem");
    expect(view.prev!.path).toBe("/hafez/ghazal/sh2");
    expect(view.next!.path).toBe("/hafez/ghazal/sh4");
    expect(view.prev!.label).toBe("غزل ۲");
    expect(view.related).toHaveLength(8);
    expect(view.related.map((r) => r.path)).not.toContain("/hafez/ghazal/sh3");
    expect(view.related.every((r) => r.path.startsWith("/hafez/ghazal/"))).toBe(true);
    expect(view.relatedLabel).toBe("غزل‌های دیگه‌ی حافظ");
    expect(view.genre).toBe("غزل");
    expect(view.crumbs.map((c) => c.name)).toEqual(["یه بیت", "شاعرها", "حافظ", "غزلیات", "غزل ۳"]);
    expect(view.recited).toBe(true);
  });

  it("has no previous on the first and no next on the last", async () => {
    expect(((await getEntry("/hafez/ghazal/sh1")) as PoemView).prev).toBeUndefined();
    expect(((await getEntry("/hafez/ghazal/sh495")) as PoemView).next).toBeUndefined();
  });

  it("is not found when it is not there (no network for a bundled book or an unknown poet)", async () => {
    expect(await getEntry("/hafez/ghazal/sh9999")).toBeNull();
    expect(await getEntry("/nobody/x/y")).toBeNull();
    expect(await getEntry("/hafez/ghazal/sh3.json")).toBeNull();
    expect(await getEntry("/hafez")).toBeNull();
  });

  it("writes the metadata with the canonical address", async () => {
    const view = (await getEntry("/hafez/ghazal/sh3")) as PoemView;
    const metadata = poemMetadata(view);
    expect(text(metadata)).toBe("غزل ۳ حافظ: اگر آن ترک شیرازی… با معنی");
    expect(metadata.alternates?.canonical).toBe("/hafez/ghazal/sh3");
  });

  it("writes the structured data: CreativeWork, AudioObject (only when recited), BreadcrumbList", async () => {
    const view = (await getEntry("/hafez/ghazal/sh3")) as PoemView;
    const [work, audio] = poemJsonLd(view);
    expect(work).toMatchObject({
      "@type": "CreativeWork",
      name: "غزل ۳ حافظ",
      genre: "غزل",
      inLanguage: "fa",
      url: "https://yebeyt.com/hafez/ghazal/sh3",
      author: { "@type": "Person", name: "حافظ", url: "https://yebeyt.com/hafez" },
      isPartOf: { name: "غزلیات حافظ", url: "https://yebeyt.com/hafez/ghazal" },
    });
    expect((work as { text: string }).text).toContain("اگر آن تُرکِ شیرازی");
    expect(audio).toMatchObject({ "@type": "AudioObject", name: "خوانش غزل ۳", inLanguage: "fa", url: "https://ganjoor.net/hafez/ghazal/sh3" });
    expect(poemJsonLd({ ...view, recited: false })).toHaveLength(1);
    const list = breadcrumbs(view.crumbs, "/hafez/ghazal/sh3");
    expect(list["@type"]).toBe("BreadcrumbList");
    expect(list.itemListElement.map((i) => i.item)).toEqual([
      "https://yebeyt.com/",
      "https://yebeyt.com/poets",
      "https://yebeyt.com/hafez",
      "https://yebeyt.com/hafez/ghazal",
      "https://yebeyt.com/hafez/ghazal/sh3",
    ]);
  });

  it("writes the Person of a poet", () => {
    const person = personJsonLd(getPoet("hafez")!);
    expect(person).toMatchObject({ "@type": "Person", name: "حافظ", alternateName: "حافظ شیرازی", url: "https://yebeyt.com/hafez", sameAs: ["https://ganjoor.net/hafez"] });
    expect(person).not.toHaveProperty("inLanguage");
  });
});

describe("the data", () => {
  it("reads a bundled poem and a bundled book with no network", async () => {
    expect((await loadPoem("/hafez/ghazal/sh3"))!.couplets).toHaveLength(9);
    expect((await loadCategory("/hafez/ghazal"))!.poems).toHaveLength(495);
    expect(await loadPoem("/hafez/ghazal/sh9999")).toBeNull();
    expect(await loadPoem("/hafez/ghazal/../x")).toBeNull();
  });

  it("only takes paths of letters, digits, underscores and hyphens", () => {
    expect(isValidPath("/hafez/ghazal/sh3")).toBe(true);
    for (const bad of ["", "/", "/a//b", "/a/b.json", "/a/%2e%2e", "/a\\b", "/a/../b"]) expect(isValidPath(bad)).toBe(false);
  });

  it("orders the most-read poems by recitations, the lower address first among equals", () => {
    const rows = mostRead([
      { id: 1, path: "/p/sh10", first: "", couplets: 1, recitations: 5, catPath: "/p" },
      { id: 2, path: "/p/sh2", first: "", couplets: 1, recitations: 5, catPath: "/p" },
      { id: 3, path: "/p/sh3", first: "", couplets: 1, recitations: 9, catPath: "/p" },
    ]);
    expect(rows.map((r) => r.path)).toEqual(["/p/sh3", "/p/sh2", "/p/sh10"]);
  });
});

describe("reserved first segments", () => {
  it("has no poet of poets.json among them", () => {
    for (const poet of allPoets()) expect(isReserved(poet.slug), poet.slug).toBe(false);
  });

  it("has every top-level folder of app/(fa) and public/", () => {
    const folders = (dir: string) => readdirSync(dir).filter((name) => statSync(join(dir, name)).isDirectory());
    const routes = folders(join(process.cwd(), "app", "(fa)")).filter((name) => !name.startsWith("["));
    for (const name of [...routes, ...folders(join(process.cwd(), "public")), ...folders(join(process.cwd(), "app")).filter((n) => !n.startsWith("(") && !n.startsWith("[") && n !== "api")]) {
      expect(RESERVED_SEGMENTS, name).toContain(name);
    }
    expect(existsSync(join(process.cwd(), "app", "(fa)", "[poet]"))).toBe(true);
  });

  it("keeps the pages that come later", () => {
    for (const name of ["fal", "games", "poets", "c", "i", "g", "en", "privacy", "terms", "support", ".well-known", "api", "sitemap", "robots.txt"]) expect(RESERVED_SEGMENTS).toContain(name);
  });
});

const sitemapUrls = (id: number): string[] => sitemapEntries(id).map((entry) => entry.url);

describe("the sitemaps", () => {
  it("splits the poems into files of at most 50,000 with stable ids", () => {
    const ids = sitemapIds();
    expect(ids[0]).toBe(0);
    expect(ids).toEqual(ids.map((_, i) => i));
    expect(ids).toHaveLength(3);
    expect(sitemapIds()).toEqual(ids);
    for (const id of ids) expect(sitemapUrls(id).length).toBeLessThanOrEqual(URLS_PER_FILE);
  });

  it("has absolute addresses on https://yebeyt.com and no duplicate over all the files", () => {
    const all = sitemapIds().flatMap(sitemapUrls);
    for (const url of all) expect(url).toMatch(/^https:\/\/yebeyt\.com(\/[A-Za-z0-9_./-]*)?$/);
    expect(new Set(all).size).toBe(all.length);
  });

  it("holds the pages, the poets and the sections in the first file and the poems after it", () => {
    const first = sitemapUrls(0);
    for (const url of ["https://yebeyt.com", "https://yebeyt.com/en", "https://yebeyt.com/poets", "https://yebeyt.com/fal", "https://yebeyt.com/games", "https://yebeyt.com/hafez", "https://yebeyt.com/hafez/ghazal", "https://yebeyt.com/saadi/golestan"]) {
      expect(first).toContain(url);
    }
    expect(first).not.toContain("https://yebeyt.com/hafez/ghazal/sh3");
    const rest = sitemapIds().slice(1).flatMap(sitemapUrls);
    expect(rest).toContain("https://yebeyt.com/hafez/ghazal/sh3");
    expect(rest).toContain("https://yebeyt.com/khayyam/robaee/sh1");
    const listed = listedPoems().all.length;
    expect(listed).toBeGreaterThan(50_000);
    expect(rest.length).toBeGreaterThanOrEqual(listed);
    expect(rest.some((url) => url.startsWith("https://yebeyt.com/roodaki/"))).toBe(true);
    expect(first).toContain("https://yebeyt.com/roodaki/baghimande");
    expect(bundledPaths().poems.length).toBeGreaterThan(1000);
  });
});

describe("addresses that surely have nothing", () => {
  it("are decided from the bundled data alone", () => {
    for (const path of ["/nobody", "/hafez/ghazal/sh9999", "/hafez/ghazal/sh3.json", "/en/foo", "/privacy/x", "/poets/x", "/hafez/ghazal/sh3/x", "/favicon.ico"]) expect(mayExist(path), path).toBe(false);
  });

  it("let everything else through", () => {
    for (const path of ["/", "/hafez", "/hafez/ghazal", "/hafez/ghazal/sh3", "/hafez/ghazal/", "/saadi/divan/ghazals/sh9999", "/en", "/en/privacy", "/privacy", "/poets", "/poets/hafez.webp", "/c/ABCD", "/i/sara", "/fal", "/games/daily", "/shots/Calm.webp", "/icon.png", "/.well-known/apple-app-site-association", "/sitemap/0.xml", "/robots.txt"]) expect(mayExist(path), path).toBe(true);
  });
});
