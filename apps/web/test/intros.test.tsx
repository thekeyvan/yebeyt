import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { About } from "../components/poetry/PoetPage";
import { allPoets } from "../lib/poetry/catalog";
import { HAFEZ_WHY_TITLE } from "../lib/poetry/hafez";
import { poetIntro } from "../lib/poetry/intros";
import { getPoet, type PoetView } from "../lib/poetry/pages";

const file = JSON.parse(readFileSync(join(process.cwd(), "..", "..", "tools", "ganjoor", "intros.json"), "utf8")) as Record<string, unknown>;

describe("tools/ganjoor/intros.json", () => {
  it("has an entry for every poet and no other key", () => {
    expect(Object.keys(file).sort()).toEqual(allPoets().map((p) => p.slug).sort());
  });

  it("holds exactly two clean paragraphs of 80 to 420 characters each", () => {
    for (const [slug, entry] of Object.entries(file)) {
      expect(Array.isArray(entry) && entry.length, slug).toBe(2);
      for (const text of entry as string[]) {
        expect(typeof text, slug).toBe("string");
        expect(text.length, slug).toBeGreaterThanOrEqual(80);
        expect(text.length, slug).toBeLessThanOrEqual(420);
        expect(text, slug).not.toMatch(/[A-Za-z]/);
        expect(text, slug).not.toMatch(/[يك]/);
        expect(text, slug).not.toMatch(/[0-9]/);
        expect(text, slug).not.toContain("  ");
        expect(text, slug).toBe(text.trim());
        expect(text, slug).not.toMatch(/(^|\s)(ن?می) [آ-ی]/);
      }
    }
  });
});

describe("poetIntro and the About card", () => {
  it("gives the two paragraphs of a poet who has them", () => {
    expect(poetIntro("hafez")).toHaveLength(2);
    expect(poetIntro("nobody")).toBeUndefined();
  });

  it("shows ours, with Hafez's subheading between his two paragraphs and the Ganjoor link under", () => {
    const view = getPoet("hafez") as PoetView;
    const [first, second] = poetIntro("hafez")!;
    const html = renderToStaticMarkup(<About view={view} />);
    expect(html.indexOf(first)).toBeGreaterThan(0);
    expect(html.indexOf(first)).toBeLessThan(html.indexOf(`<h3>${HAFEZ_WHY_TITLE}</h3>`));
    expect(html.indexOf(`<h3>${HAFEZ_WHY_TITLE}</h3>`)).toBeLessThan(html.indexOf(second));
    expect(html).toContain("https://ganjoor.net/hafez");
  });

  it("falls back to Ganjoor's bio for a poet we have not written", () => {
    const base = getPoet("hafez") as PoetView;
    const view = { ...base, isHafez: false, poet: { ...base.poet, slug: "nobody", bio: "اول\nدوم" } };
    const html = renderToStaticMarkup(<About view={view} />);
    expect(html).toContain("<p>اول</p><p>دوم</p>");
    expect(html).not.toContain("<h3>");
    expect(html).toContain("https://ganjoor.net/nobody");
  });
});
