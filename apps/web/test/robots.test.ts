import { describe, expect, it } from "vitest";
import { GET as getIndex } from "../app/sitemap-index.xml/route";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import { allPoets } from "../lib/poetry/catalog";
import { sitemapEntries, sitemapIds } from "../lib/poetry/sitemap";

describe("robots", () => {
  const { rules, sitemap, host } = robots();
  const ai = (rules as { userAgent: string[]; allow: string[]; disallow: string }[])[1]!;

  it("leaves the rule for everyone as it was and names the sitemap index", () => {
    expect(rules).toHaveLength(2);
    expect((rules as unknown[])[0]).toEqual({ userAgent: "*", allow: "/", disallow: "/api/" });
    expect(sitemap).toBe("https://yebeyt.com/sitemap-index.xml");
    expect(host).toBe("https://yebeyt.com");
  });

  it("lets GPTBot and ClaudeBot read only the pages about yebeyt and the poets' pages", () => {
    expect(ai.userAgent).toEqual(["GPTBot", "ClaudeBot"]);
    expect(ai.disallow).toBe("/");
    for (const path of ["/$", "/en", "/games", "/fal$", "/poets", "/hafez$"]) expect(ai.allow).toContain(path);
    const poetRules = ai.allow.filter((a) => /^\/[^/]+\$$/.test(a) && a !== "/$" && a !== "/fal$");
    expect(poetRules.sort()).toEqual(allPoets().map((p) => `/${p.slug}$`).sort());
    for (const path of ai.allow) expect(path.replace(/\$$/, "").split("/").length).toBeLessThanOrEqual(2);
  });

  it("keeps every poet's poems and sections closed to them", () => {
    const opens = (rule: string, path: string) => (rule.endsWith("$") ? path === rule.slice(0, -1) : path.startsWith(rule));
    const open = allPoets().filter((p) => ai.allow.some((a) => opens(a, `/${p.slug}/ghazal/sh1`)));
    expect(open.map((p) => p.slug)).toEqual([]);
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
