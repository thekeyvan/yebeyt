import { describe, expect, it } from "vitest";
import { GET } from "../app/.well-known/apple-app-site-association/route";
import { aasa } from "../lib/aasa";
import { RESERVED_SEGMENTS } from "../lib/poetry/reserved";

type Component = { "/": string; exclude?: true };
const components = (aasa.applinks.details[0]!.components as Component[]);

/** Apple's `*` (any run of characters, also none) and `?` (one character) against a whole path; the first component that matches decides. */
const matches = (pattern: string, path: string): boolean => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`).test(path);
const opens = (path: string): boolean => {
  const hit = components.find((c) => matches(c["/"], path));
  return !!hit && !hit.exclude;
};

describe("apple-app-site-association", () => {
  it("names the app and the App Clip", () => {
    expect(aasa.applinks.details[0]!.appIDs).toEqual(["95YDC2AP63.com.yebeyt.app"]);
    expect(aasa.appclips).toEqual({ apps: ["95YDC2AP63.com.yebeyt.app.Clip"] });
  });

  it("opens the link pages, poets, sections and poems in the app", () => {
    for (const path of ["/c/7KQ2", "/i/sara", "/g/AB12", "/hafez", "/hafez/ghazal", "/hafez/ghazal/sh3", "/khayyam/robaee/sh1", "/saadi/golestan/sh1/sh2"]) expect(opens(path), path).toBe(true);
  });

  it("leaves the pages of the site and its files in the browser", () => {
    for (const path of ["/", "/fal", "/games", "/en", "/en/privacy", "/privacy", "/terms", "/support", "/poets", "/api/fal/3", "/api/fal/3/card.png", "/og/home", "/og/poet/hafez", "/sitemap-index.xml", "/sitemap/0.xml", "/robots.txt", "/.well-known/apple-app-site-association", "/icon.png", "/shots/home.webp", "/poets/hafez.webp"]) {
      expect(opens(path), path).toBe(false);
    }
  });

  it("excludes every reserved first segment that is not a link page", () => {
    for (const segment of RESERVED_SEGMENTS.filter((s) => !["c", "i", "g"].includes(s))) expect(opens(`/${segment}`), segment).toBe(false);
  });

  it("is served as JSON, with no redirect", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(await res.json()).toEqual(aasa);
  });
});
