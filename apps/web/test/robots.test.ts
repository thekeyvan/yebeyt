import { describe, expect, it } from "vitest";
import { GET as getIndex } from "../app/sitemap-index.xml/route";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import { sitemapEntries, sitemapIds } from "../lib/poetry/sitemap";

describe("robots", () => {
  it("allows everything but /api/, shuts out the AI training crawlers and names the sitemap index", () => {
    expect(robots()).toEqual({ rules: [{ userAgent: "*", allow: "/", disallow: "/api/" }, { userAgent: ["GPTBot", "ClaudeBot"], disallow: "/" }], sitemap: "https://yebeyt.com/sitemap-index.xml", host: "https://yebeyt.com" });
  });
});

describe("the sitemap index", () => {
  it("lists exactly the generated sitemap files, with absolute addresses", async () => {
    const res = await getIndex();
    expect(res.headers.get("content-type")).toContain("application/xml");
    const xml = await res.text();
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<sitemapindex xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual(sitemapIds().map((id) => `https://yebeyt.com/sitemap/${id}.xml`));
    expect(locs.length).toBeGreaterThan(1);
  });
});

describe("the first sitemap file", () => {
  const urls = sitemapEntries(0).map((e) => e.url);

  it("lists every page of the site, in both languages, and no link page or api address", () => {
    for (const path of ["", "/en", "/fal", "/games", "/poets", "/privacy", "/terms", "/support", "/en/privacy", "/en/terms", "/en/support"]) expect(urls).toContain(`https://yebeyt.com${path}`);
    for (const url of urls) expect(url).not.toMatch(/^https:\/\/yebeyt\.com\/(c|i|g|api|og)(\/|$)/);
  });

  it("marks the pages that exist in both languages with their twins", () => {
    const entry = (url: string) => sitemapEntries(0).find((e) => e.url === url);
    expect(entry("https://yebeyt.com")?.alternates?.languages).toEqual({ fa: "https://yebeyt.com", en: "https://yebeyt.com/en" });
    expect(entry("https://yebeyt.com/en/privacy")?.alternates?.languages).toEqual({ fa: "https://yebeyt.com/privacy", en: "https://yebeyt.com/en/privacy" });
    expect(entry("https://yebeyt.com/fal")?.alternates).toBeUndefined();
  });

  it("is what app/sitemap.ts serves", async () => {
    expect(await sitemap({ id: Promise.resolve("0") })).toEqual(sitemapEntries(0));
  });
});
