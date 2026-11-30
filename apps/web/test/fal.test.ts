import { describe, expect, it } from "vitest";
import { GET as getFal } from "../app/api/fal/[n]/route";
import { GET as getCard } from "../app/api/fal/[n]/card.png/route";
import { GET as getStory } from "../app/api/fal/[n]/story.png/route";
import { falCardPng, falStoryPng } from "../lib/cards/falCard";
import { pictureCache } from "../lib/cards/cache";
import { falFaq } from "../lib/fal/copy";
import { falPageCardPng } from "../lib/cards/falPageCard";
import { readData } from "../lib/data";
import { falEntry, ghazalCount, parseN, type FalEntry } from "../lib/fal/entry";
import { pickGhazal } from "../lib/fal/pick";
import { falReading } from "../lib/fal/reading";
import type { BundledFile } from "../lib/poetry/models";

const size = (png: Buffer) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });
const isPng = (png: Buffer) => png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const call = (handler: typeof getFal, n: string) => handler(new Request("http://x"), { params: Promise.resolve({ n }) });

describe("the reading of a fal", () => {
  const poem = { path: "/hafez/ghazal/sh1", couplets: [{ m1: "الف", m2: "ب", meaning: " یه   معنی\n ساده ", ai: true as const }] };

  it("is the text written for the poem when there is one", () => {
    expect(falReading(poem, { "/hafez/ghazal/sh1": "  نوشته‌ی دستی " })).toEqual({ reading: "نوشته‌ی دستی", ai: false });
  });

  it("else the first couplet's meaning with its whitespace collapsed, and its AI flag", () => {
    expect(falReading(poem, {})).toEqual({ reading: "یه معنی ساده", ai: true });
    expect(falReading({ ...poem, couplets: [{ m1: "الف", m2: "ب", meaning: "معنی" }] }, {})).toEqual({ reading: "معنی", ai: false });
  });

  it("is null with neither", () => {
    expect(falReading({ ...poem, couplets: [{ m1: "الف", m2: "ب" }] }, {})).toBeNull();
    expect(falReading({ ...poem, couplets: [] }, {})).toBeNull();
  });
});

describe("the random pick", () => {
  it("stays in 1 to the count, whatever the random numbers are", () => {
    for (const value of [0, 1, 494, 495, 0xfffffe00, 123456789]) {
      const n = pickGhazal(495, (values) => ((values[0] = value), values));
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(495);
    }
  });

  it("throws away a draw that would favour low numbers", () => {
    const draws = [0xffffffff, 7];
    expect(pickGhazal(495, (values) => ((values[0] = draws.shift()!), values))).toBe(8);
  });

  it("uses crypto when it is not given numbers", () => {
    for (let i = 0; i < 50; i++) expect(pickGhazal(495)).toBeLessThanOrEqual(495);
  });
});

describe("the fal's data and route", () => {
  it("counts the 495 ghazals and reads the numbers of an address strictly", () => {
    expect(ghazalCount()).toBe(495);
    expect([parseN("1"), parseN("495"), parseN("07"), parseN("1e2"), parseN("-3"), parseN("")]).toEqual([1, 495, NaN, NaN, NaN, NaN]);
  });

  it("answers 404 for a number that is not a ghazal", async () => {
    for (const n of ["0", "496", "abc", "1.5", "01", "-1"]) {
      const response = await call(getFal, n);
      expect(response.status, n).toBe(404);
      expect(response.headers.get("x-robots-tag")).toBe("noindex");
    }
    expect(await falEntry(0)).toBeNull();
  });

  it("answers the first couplet and the reading with the headers", async () => {
    const response = await call(getFal, "255");
    expect(response.status).toBe(200);
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(response.headers.get("cache-control")).toBe("public, max-age=86400");
    const body = (await response.json()) as FalEntry;
    expect(body).toMatchObject({ n: 255, path: "/hafez/ghazal/sh255", ai: expect.any(Boolean) });
    expect(body.m1).toContain("یوسفِ گم‌گشته");
    expect(body.reading).toBeTruthy();
    expect(Object.keys(body).sort()).toEqual(["ai", "m1", "m2", "n", "path", "reading"]);
  });

  it("has a reading for every ghazal of the divan", () => {
    const book = readData<BundledFile>("book-24.json");
    expect(book.poems.every((poem) => falReading(poem))).toBe(true);
  });
});

describe("the share cards", () => {
  it("are PNGs of the right size from the routes, with the headers", async () => {
    for (const [handler, width, height, file] of [[getCard, 1200, 630, "card"], [getStory, 1080, 1920, "story"]] as const) {
      const response = await call(handler, "255");
      expect(response.status, file).toBe(200);
      expect(response.headers.get("content-type")).toBe("image/png");
      expect(response.headers.get("x-robots-tag")).toBe("noindex");
      expect(response.headers.get("cache-control")).toBe("public, max-age=86400");
      const png = Buffer.from(await response.arrayBuffer());
      expect(isPng(png)).toBe(true);
      expect(size(png)).toEqual({ width, height });
      expect((await call(handler, "500")).status).toBe(404);
    }
  });

  it("draw the page's own picture at 1200×630", async () => {
    const png = await falPageCardPng();
    expect(isPng(png)).toBe(true);
    expect(size(png)).toEqual({ width: 1200, height: 630 });
  });

  it("draw the ghazal with the longest hemistich, and one without a reading, without throwing", async () => {
    const book = readData<BundledFile>("book-24.json");
    const longest = book.poems.reduce((best, poem) => {
      const c = poem.couplets[0]!;
      return Math.max(c.m1.length, c.m2.length) > Math.max(best.couplets[0]!.m1.length, best.couplets[0]!.m2.length) ? poem : best;
    });
    const entry = (await falEntry(Number(longest.path.replace(/\D+/g, ""))))!;
    expect(size(await falCardPng(entry))).toEqual({ width: 1200, height: 630 });
    expect(size(await falStoryPng(entry))).toEqual({ width: 1080, height: 1920 });
    expect(size(await falStoryPng({ ...entry, n: 1001, reading: null }))).toEqual({ width: 1080, height: 1920 });
    expect(size(await falStoryPng({ ...entry, n: 1002, reading: "کلمه ".repeat(400) }))).toEqual({ width: 1080, height: 1920 });
  }, 20_000);
});

describe("the picture cache", () => {
  it("draws a picture once and keeps the most recently used ones", async () => {
    const cache = pictureCache(2);
    let drawn = 0;
    const draw = (n: number) => cache(n, async () => (drawn++, Buffer.from([n])));
    await draw(1);
    await draw(1);
    expect(drawn).toBe(1);
    await draw(2);
    await draw(1);
    await draw(3);
    expect(drawn).toBe(3);
    await draw(1);
    expect(drawn).toBe(3);
    await draw(2);
    expect(drawn).toBe(4);
  });
});

describe("the fal's questions", () => {
  it("say the draw is random, so the same ghazal can come again", () => {
    const answer = falFaq(495).find((item) => item.q === "هر بار یه غزل دیگه میاد؟")!.a;
    expect(answer).toContain("تصادفی");
    expect(answer).toContain("۴۹۵");
    expect(answer).not.toMatch(/^آره/);
  });
});
