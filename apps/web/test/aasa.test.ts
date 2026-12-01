import { describe, expect, it } from "vitest";
import { GET } from "../app/.well-known/apple-app-site-association/route";
import { aasa } from "../lib/aasa";

type Component = { "/": string };
const components = (aasa.applinks.details[0]!.components as Component[]);

/** Apple's `*` (any run of characters, also none) and `?` (one character) against a whole path; the first component that matches decides. */
const matches = (pattern: string, path: string): boolean => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`).test(path);
const opens = (path: string): boolean => {
  const hit = components.find((c) => matches(c["/"], path));
  return !!hit;
};

describe("apple-app-site-association", () => {
  it("names the app and the App Clip", () => {
    expect(aasa.applinks.details[0]!.appIDs).toEqual(["95YDC2AP63.com.yebeyt.app"]);
    expect(aasa.appclips).toEqual({ apps: ["95YDC2AP63.com.yebeyt.app.Clip"] });
  });

  it("claims exactly the three link pages", () => {
    expect(components).toEqual([{ "/": "/c/*" }, { "/": "/g/*" }, { "/": "/i/*" }]);
    for (const path of ["/c/7KQ2", "/i/sara", "/g/AB12"]) expect(opens(path), path).toBe(true);
  });

  it("leaves the home, poetry addresses and the site's pages in the browser", () => {
    for (const path of ["/", "/hafez", "/hafez/ghazal", "/hafez/ghazal/sh3", "/fal", "/games", "/en", "/privacy", "/poets", "/api/fal/3", "/og/home", "/robots.txt"]) expect(opens(path), path).toBe(false);
  });

  it("is served as JSON, with no redirect", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(await res.json()).toEqual(aasa);
  });
});
