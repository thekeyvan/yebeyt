import { expect, test } from "@playwright/test";

const ORIGIN = "https://yebeyt.com";
const PAGES = ["/", "/en", "/en/privacy", "/hafez", "/masood", "/masood/divan-masood/ghasidemk/sh1", "/hafez/ghazal", "/hafez/ghazal/sh3", "/khayyam/robaee/sh1", "/games", "/fal", "/poets", "/privacy"];

test.describe("sharing pictures", () => {
  for (const path of PAGES) {
    test(`${path} has absolute Open Graph and Twitter tags and a 1200×630 PNG`, async ({ page }) => {
      await page.goto(path);
      const content = (selector: string) => page.locator(selector).getAttribute("content");
      const image = (await content('meta[property="og:image"]'))!;
      expect(image).toMatch(new RegExp(`^${ORIGIN}/og/[\\w/-]+\\?v=\\w+$`));
      expect(await content('meta[property="og:image:width"]')).toBe("1200");
      expect(await content('meta[property="og:image:height"]')).toBe("630");
      expect(await content('meta[property="og:image:alt"]')).toMatch(/\S/);
      expect(await content('meta[name="twitter:card"]')).toBe("summary_large_image");
      expect(await content('meta[name="twitter:image"]')).toBe(image);
      await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
      await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveCount(0); // until the App Store id is set
      const res = await page.request.get(image.replace(ORIGIN, ""));
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toBe("image/png");
      expect(res.headers()["cache-control"]).toBe("public, max-age=86400, s-maxage=31536000");
      const png = await res.body();
      expect(png.subarray(1, 4).toString()).toBe("PNG");
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    });
  }

  test("a path that is not there has no picture", async ({ request }) => {
    expect((await request.get("/og/poet/nobody")).status()).toBe(404);
    expect((await request.get("/og/page/hafez/nowhere")).status()).toBe(404);
  });
});

test.describe("robots, sitemaps and universal links", () => {
  test("/robots.txt allows the site, keeps out /api/ and names the sitemap index", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain("User-Agent: *");
    expect(text).toContain("Allow: /");
    expect(text).toContain("Disallow: /api/");
    expect(text).toContain(`Sitemap: ${ORIGIN}/sitemap-index.xml`);
  });

  test("/sitemap-index.xml lists the files, each of which is well formed", async ({ request }) => {
    const index = await request.get("/sitemap-index.xml");
    expect(index.status()).toBe(200);
    expect(index.headers()["content-type"]).toContain("application/xml");
    const files = [...(await index.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
    expect(files).toEqual([0, 1, 2].map((id) => `${ORIGIN}/sitemap/${id}.xml`));
    const first = await request.get(files[0]!.replace(ORIGIN, ""));
    expect(first.status()).toBe(200);
    const xml = await first.text();
    expect(xml).toMatch(/^<\?xml[^>]*\?>\s*<urlset /);
    expect(xml.trimEnd()).toMatch(/<\/urlset>$/);
    expect(xml).toContain(`<loc>${ORIGIN}/games</loc>`);
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}/en"`);
    expect(xml).not.toMatch(/<loc>[^<]*\/(c|i|g|api)\//);
    expect((await request.get(files[1]!.replace(ORIGIN, ""))).status()).toBe(200);
  });

  test("/.well-known/apple-app-site-association is JSON", async ({ request }) => {
    const res = await request.get("/.well-known/apple-app-site-association");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/json");
    const body = await res.json();
    expect(body.applinks.details[0].components.at(-1)).toEqual({ "/": "/*" });
  });

  test("the link pages and the 404 are not indexed", async ({ page }) => {
    // The two kinds of 404 (the global one, and a missing poem of a book that is not bundled) each carry exactly one noindex tag.
    for (const path of ["/c/7KQ2", "/i/sara", "/g/AB12", "/hafez/nowhere", "/saadi/divan/ghazals/nowhere"]) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]'), path).toHaveCount(1);
      await expect(page.locator('meta[name="robots"]'), path).toHaveAttribute("content", /noindex/);
    }
  });
});
