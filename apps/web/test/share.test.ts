import { writeFileSync } from "node:fs";
import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import { GET as getGames } from "../app/og/games/route";
import { GET as getHome } from "../app/og/home/route";
import { GET as getFal } from "../app/og/fal/route";
import { GET as getPage } from "../app/og/page/[...path]/route";
import { GET as getPoet } from "../app/og/poet/[slug]/route";
import { metadata as faHome } from "../app/(fa)/page";
import { metadata as enHome } from "../app/(en)/en/page";
import { metadata as games } from "../app/(fa)/games/page";
import { metadata as fal } from "../app/(fa)/fal/page";
import { metadata as poets } from "../app/(fa)/poets/page";
import { metadata as privacy } from "../app/(fa)/privacy/page";
import { FONTS, fitSize, newCard } from "../lib/cards/canvas";
import { homeCardPng, gamesCardPng } from "../lib/cards/ogHome";
import { NAME_WIDTH, poemCardPng, poetCardPng, sectionCardPng } from "../lib/cards/ogPoetry";
import { getEntry, getPoet as poetView, type PoemView, type SectionView } from "../lib/poetry/pages";
import { poemMetadata, poetMetadata, sectionMetadata } from "../lib/poetry/seo";
import { readData } from "../lib/data";
import type { BundledFile } from "../lib/poetry/models";
import { CARDS_VERSION } from "../lib/cards/version";
import { appBanner, withShare, SHARE_SIZE } from "../lib/share";

const dims = (png: Buffer) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });
const isPng = (png: Buffer) => png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const params = <T,>(value: T) => ({ params: Promise.resolve(value) });
const call = (handler: (r: Request, c: never) => Promise<Response> | Response, context: unknown) => handler(new Request("http://x"), context as never);

describe("appBanner", () => {
  it("names the app and the page when the App Store id is known", () => {
    expect(appBanner("/hafez", "123456789")).toBe("app-id=123456789, app-argument=https://yebeyt.com/hafez");
    expect(appBanner("/", "123456789")).toBe("app-id=123456789, app-argument=https://yebeyt.com/");
  });
  it("is left out without an id", () => {
    expect(appBanner("/hafez", "")).toBeNull();
  });
});

describe("withShare", () => {
  const base = { openGraph: { title: "T", description: "D", url: "/x" } };
  const image = { path: "/og/home", alt: "A" };

  it("gives the Open Graph and Twitter picture with absolute address, size and alt", () => {
    const meta = withShare(base, "/x", image, "");
    expect(meta.openGraph).toMatchObject({ title: "T", images: [{ url: `https://yebeyt.com/og/home?v=${CARDS_VERSION}`, width: 1200, height: 630, alt: "A", type: "image/png" }] });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image", title: "T", description: "D", images: [{ url: `https://yebeyt.com/og/home?v=${CARDS_VERSION}`, alt: "A" }] });
    expect(meta.other).toBeUndefined();
  });

  it("adds the Smart App Banner only with an id", () => {
    expect(withShare(base, "/x", image, "42").other).toEqual({ "apple-itunes-app": "app-id=42, app-argument=https://yebeyt.com/x" });
  });
});

const expectShare = (meta: Metadata, path: string) => {
  const url = `https://yebeyt.com${path}?v=${CARDS_VERSION}`;
  expect(meta.openGraph?.images, path).toEqual([{ url, width: SHARE_SIZE.width, height: SHARE_SIZE.height, alt: expect.stringMatching(/\S/), type: "image/png" }]);
  expect((meta.twitter as { card?: string } | null)?.card).toBe("summary_large_image");
  expect((meta.twitter as { images?: unknown } | null)?.images).toEqual([{ url, alt: expect.stringMatching(/\S/) }]);
};

describe("the picture addresses", () => {
  it("carry the cards' version, so a new design gets new addresses", () => {
    expect(CARDS_VERSION).toMatch(/^\w+$/);
    const url = (withShare({ openGraph: {} }, "/x", { path: "/og/home", alt: "A" }, "").openGraph?.images as { url: string }[])[0]!.url;
    expect(url).toBe(`https://yebeyt.com/og/home?v=${CARDS_VERSION}`);
  });
});

describe("every page's share tags", () => {
  it("are on the pages with a fixed card", () => {
    expectShare(faHome, "/og/home");
    expectShare(enHome, "/og/home");
    expectShare(games, "/og/games");
    expectShare(fal, "/og/fal");
    expectShare(poets, "/og/home");
    expectShare(privacy, "/og/home");
  });

  it("are on the poet, section and poem pages", async () => {
    expectShare(poetMetadata(poetView("hafez")!), "/og/poet/hafez");
    expectShare(sectionMetadata((await getEntry("/hafez/ghazal")) as SectionView), "/og/page/hafez/ghazal");
    expectShare(poemMetadata((await getEntry("/hafez/ghazal/sh3")) as PoemView), "/og/page/hafez/ghazal/sh3");
  });
});

describe("the pictures", () => {
  it("are 1200×630 PNG files", async () => {
    const hafez = (await getEntry("/hafez/ghazal/sh3")) as PoemView;
    const section = (await getEntry("/hafez/ghazal")) as SectionView;
    for (const png of [
      await homeCardPng(),
      await gamesCardPng(),
      await poetCardPng(poetView("hafez")!),
      await poetCardPng(poetView("sanaee")!),
      await poemCardPng(hafez),
      await sectionCardPng(section),
    ]) {
      expect(isPng(png)).toBe(true);
      expect(dims(png)).toEqual({ width: 1200, height: 630 });
    }
  });

  it("draw the longest bundled couplet", async () => {
    const poems = [...readData<BundledFile>("book-24.json").poems, ...readData<BundledFile>("book-31.json").poems, ...readData<BundledFile>("book-316.json").poems];
    const longest = poems.reduce((a, b) => ((b.couplets[0]?.m1.length ?? 0) + (b.couplets[0]?.m2.length ?? 0) > (a.couplets[0]?.m1.length ?? 0) + (a.couplets[0]?.m2.length ?? 0) ? b : a));
    const view = (await getEntry(longest.path)) as PoemView;
    const png = await poemCardPng(view);
    expect(dims(png)).toEqual({ width: 1200, height: 630 });
  });
});

describe("names and titles that must fit", () => {
  const measure = (family: string, text: string, size: number, weight = "") => {
    const { ctx } = newCard(10, 10);
    ctx.font = `${weight} ${size}px ${family}`.trim();
    return ctx.measureText(text).width;
  };

  it("every poet's name fits beside the circle at some size from 70 up, and so does the line under it", () => {
    for (const poet of readData<{ poets: { slug: string; nickname: string }[] }>("poets.json").poets) {
      const { ctx } = newCard(10, 10);
      const name = fitSize(ctx, FONTS.title, [poet.nickname], NAME_WIDTH, 170, 70);
      expect(name, poet.slug).toBeGreaterThanOrEqual(70);
      expect(measure(FONTS.title, poet.nickname, name), poet.slug).toBeLessThanOrEqual(NAME_WIDTH);
      const line = `دیوان ${poet.nickname} · یه بیت`;
      const size = fitSize(ctx, FONTS.ui, [line], NAME_WIDTH, 38, 20, "500");
      expect(measure(FONTS.ui, line, size, "500"), poet.slug).toBeLessThanOrEqual(NAME_WIDTH);
    }
  });

  it("draws a poet that is not in the library, and the longest title of a white card", async () => {
    const masood = poetView("masood")!;
    expect(dims(await poetCardPng(masood))).toEqual({ width: 1200, height: 630 });
    const view = (await getEntry("/hafez/ghazal/sh3")) as PoemView;
    const title = Array.from({ length: 30 }, () => "قصیده شمارهٔ").join(" ");
    const png = await poemCardPng({ ...view, poem: { ...view.poem, path: "/hafez/longtitle", title } });
    expect(dims(png)).toEqual({ width: 1200, height: 630 });
    if (process.env.OG_SAMPLE_DIR) {
      writeFileSync(`${process.env.OG_SAMPLE_DIR}/og-poet-masood.png`, await poetCardPng(masood));
      writeFileSync(`${process.env.OG_SAMPLE_DIR}/og-poet-parvin.png`, await poetCardPng(poetView("parvin")!));
      writeFileSync(`${process.env.OG_SAMPLE_DIR}/og-page-longtitle.png`, png);
    }
  });
});

describe("a hemistich far longer than any bundled one", () => {
  it("is broken at word boundaries and drawn whole", async () => {
    const view = (await getEntry("/hafez/ghazal/sh3")) as PoemView;
    const long = Array.from({ length: 40 }, () => "سرگشته‌ی کوی دوست").join(" ");
    const png = await poemCardPng({ ...view, poem: { ...view.poem, path: "/hafez/long", couplets: [{ m1: long, m2: long }] } });
    expect(dims(png)).toEqual({ width: 1200, height: 630 });
    if (process.env.OG_SAMPLE) writeFileSync(process.env.OG_SAMPLE, png);
  });
});

describe("the picture routes", () => {
  it("answer with a PNG and a long cache", async () => {
    for (const res of [await getHome(), await getGames(), await getFal(), await call(getPoet, params({ slug: "hafez" })), await call(getPage, params({ path: ["hafez", "ghazal", "sh3"] }))]) {
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("image/png");
      expect(res.headers.get("cache-control")).toBe("public, max-age=86400, s-maxage=31536000");
      expect(isPng(Buffer.from(await res.arrayBuffer()))).toBe(true);
    }
  });

  it("answer 404 for a poet or path that is not there", async () => {
    expect((await call(getPoet, params({ slug: "nobody" }))).status).toBe(404);
    expect((await call(getPage, params({ path: ["hafez", "nowhere"] }))).status).toBe(404);
    expect((await call(getPage, params({ path: ["fal"] }))).status).toBe(404);
    expect((await call(getPage, params({ path: ["hafez", "a b"] }))).status).toBe(404);
  });
});
