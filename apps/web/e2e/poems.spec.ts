import { expect, test, type Page } from "@playwright/test";

const phone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;
const PAGES = ["/poets", "/hafez", "/hafez/ghazal", "/hafez/ghazal/sh3", "/khayyam/robaee/sh3"];

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("a poem has every couplet and every meaning in the HTML, one H1 and its title", async ({ page }) => {
    await page.goto("/hafez/ghazal/sh3");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("غزل ۳ حافظ");
    await expect(page).toHaveTitle("غزل ۳ حافظ: اگر آن ترک شیرازی… با معنی");
    await expect(page.locator(".s-couplet")).toHaveCount(9);
    await expect(page.locator(".s-cmeaning p")).toHaveCount(9);
    for (const text of await page.locator(".s-cmeaning p").allTextContents()) expect(text.length).toBeGreaterThan(10);
    await expect(page.locator(".s-cmeaning[open]")).toHaveCount(2);
    await expect(page.locator(".s-summary")).toContainText("خلاصه از گنجور");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://yebeyt.com/hafez/ghazal/sh3");
    const types = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((text) => [JSON.parse(text)].flat().map((item) => item["@type"]));
    expect(types).toEqual(["WebSite", "Organization", "CreativeWork", "AudioObject", "BreadcrumbList"]);
  });

  test("a missing address answers 404 with the whole Persian page in the HTML", async ({ page }) => {
    for (const path of ["/nobody", "/hafez/ghazal/sh9999", "/en/foo"]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
      await expect(page.locator("html"), path).toHaveAttribute("lang", "fa");
      await expect(page.locator("html"), path).toHaveAttribute("dir", "rtl");
      await expect(page.locator("h1"), path).toHaveText("این صفحه پیدا نشد");
      await expect(page.locator('a[href="/poets"]').first(), path).toBeAttached();
      await expect(page.locator('a[href="/"]').first(), path).toBeAttached();
    }
  });

  test("on a phone the couplets past the sixth open without JavaScript", async ({ page }) => {
    await page.goto("/hafez/ghazal/sh3");
    const rest = page.locator(".s-rest");
    if (phone(page)) {
      await expect(rest).toBeHidden();
      await expect(page.locator(".s-more")).toHaveText("۳ بیت دیگه ↓");
      await page.locator(".s-more").click();
      await expect(rest).toBeVisible();
    } else {
      await expect(rest).toBeVisible();
      await expect(page.locator(".s-more")).toBeHidden();
    }
  });

  test("Hafez's «درباره» is our two paragraphs with the design's subheading between", async ({ page }) => {
    await page.goto("/hafez");
    const about = page.locator(".s-about");
    await expect(about.locator("p")).toHaveCount(2);
    await expect(about.locator("p").first()).toContainText("از زندگی حافظ چیز زیادی نمی‌دونیم");
    await expect(about.locator("h3")).toHaveText("چرا هنوز حافظ می‌خونیم؟");
    await expect(about.locator("p").nth(1)).toContainText("فال حافظ رسم شب یلدا و نوروز شده");
    await expect(about.locator(".s-about-link")).toHaveAttribute("href", "https://ganjoor.net/hafez");
  });

  test("a poet of the library and one outside it show our two paragraphs and the Ganjoor link", async ({ page }) => {
    for (const slug of ["saadi", "daye"]) {
      await page.goto(`/${slug}`);
      const about = page.locator(".s-about");
      await expect(about.locator("p")).toHaveCount(2);
      await expect(about.locator("h3")).toHaveCount(0);
      await expect(about.locator(".s-about-link")).toHaveAttribute("href", `https://ganjoor.net/${slug}`);
    }
  });

  test("the poet page and the section page list everything", async ({ page }) => {
    await page.goto("/hafez");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText("حافظ");
    await expect(page).toHaveTitle("دیوان حافظ: غزلیات با معنی و خوانش · یه بیت");
    await expect(page.locator(".s-plist li")).toHaveCount(10);
    await expect(page.locator(".s-book-card .s-chips a")).toHaveCount(5);
    await expect(page.locator('section[aria-labelledby="loose-h"] .s-chips a')).toHaveCount(3);
    await expect(page.locator('.s-phero a[href="/fal"]')).toBeVisible();
    const types = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((text) => [JSON.parse(text)].flat().map((item) => item["@type"]));
    expect(types).toEqual(["WebSite", "Organization", "Person", "BreadcrumbList"]);
    await page.goto("/hafez/ghazal");
    await expect(page.locator("h1")).toHaveText("غزلیات حافظ");
    await expect(page).toHaveTitle("غزلیات حافظ: همه‌ی ۴۹۵ غزل · یه بیت");
    await expect(page.locator(".s-rows li")).toHaveCount(495);
  });

  test("a poem of a book that is not bundled comes from ganjoor-data", async ({ page }) => {
    await page.goto("/saadi/divan/ghazals/sh1");
    await expect(page.locator("h1")).toContainText("غزل ۱ سعدی");
    await expect(page.locator(".s-couplet")).toHaveCount(2);
    await expect(page.locator(".s-cmeaning p")).toHaveCount(1);
    await expect(page.locator(".s-cmeaning small")).toHaveText("با کمک هوش مصنوعی");
    await expect(page.locator(".s-summary small")).toContainText("نوشته‌شده با کمک هوش مصنوعی");
    await expect(page.locator(".s-pager a")).toHaveAttribute("href", "/saadi/divan/ghazals/sh2");
    await page.goto("/saadi/divan/ghazals");
    await expect(page.locator(".s-rows li")).toHaveCount(2);
  });
});

test.describe("the pages", () => {
  for (const path of PAGES) {
    test(`${path} has no horizontal scroll`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("load");
      const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect(scroll).toBeLessThanOrEqual(client);
      await expect(page.locator("h1")).toHaveCount(1);
    });
  }

  test("every hemistich of the side-by-side couplets stays on one line from 1024 to 1440 px", async ({ page, browserName }) => {
    test.skip(phone(page), "a phone stacks them");
    test.setTimeout(120_000); // twelve pages
    // WebKit hangs when its window is resized in a test, so it is only checked at its own width; Chromium is resized.
    for (const width of browserName === "chromium" ? [1024, 1180, 1280, 1440] : [1280]) {
      if (browserName === "chromium") await page.setViewportSize({ width, height: 800 });
      for (const path of ["/hafez/ghazal/sh3", "/hafez/ghazal/sh1", "/hafez/ghazal/sh255"]) {
        await page.goto(path);
        // `fonts.ready` sometimes never settles in WebKit, so it is raced against a short timeout (the page's load has waited for the fonts it uses).
        await page.evaluate(() => Promise.race([document.fonts.ready.then(() => undefined), new Promise<void>((done) => setTimeout(done, 3000))]));
        const lines = await page.locator(".s-couplet-text span").evaluateAll((spans) => spans.map((span) => span.getBoundingClientRect().height / parseFloat(getComputedStyle(span).lineHeight)));
        expect(lines.length).toBeGreaterThan(10);
        for (const count of lines) expect(count, `${path} at ${width}`).toBeLessThan(1.5);
      }
    }
  });

  test("on a phone the side cards are short bars as wide as the page", async ({ page }) => {
    test.skip(!phone(page), "the bars are for phones");
    await page.goto("/hafez/ghazal/sh3");
    const width = await page.locator(".s-poem-grid").evaluate((el) => el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft) - parseFloat(getComputedStyle(el).paddingRight));
    for (const selector of [".s-side-fire", ".s-side-amber", ".s-side-app"]) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.width, selector).toBeGreaterThanOrEqual(width * 0.9);
      expect(box.height, selector).toBeLessThan(selector === ".s-side-app" ? 200 : 140);
    }
  });

  test("the poem column lines up with the breadcrumbs and the related list", async ({ page }) => {
    test.skip(phone(page), "measured on a desktop");
    await page.goto("/hafez/ghazal/sh3");
    const edge = (selector: string) => page.locator(selector).first().evaluate((el) => Math.round(el.getBoundingClientRect().right));
    const crumbs = await edge(".s-crumbs ol");
    expect(await edge(".s-poem-h1")).toBeLessThanOrEqual(crumbs + 1);
    expect(await edge(".s-poem-h1")).toBeGreaterThanOrEqual(crumbs - 40);
    expect(await edge("#related-h")).toBeLessThanOrEqual(crumbs + 1);
  });

  test("a missing poem, section and poet answer 404 with the Persian page", async ({ page }) => {
    test.setTimeout(90_000); // five first renders in one test
    for (const path of ["/hafez/ghazal/sh9999", "/saadi/divan/ghazals/sh9999", "/nobody", "/nobody/x/y", "/hafez/ghazal/sh3.json"]) {
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response?.status(), path).toBe(404);
      await expect(page.locator("h1")).toHaveText("این صفحه پیدا نشد");
      await expect(page.locator('main a[href="/poets"]')).toBeVisible();
    }
  });

  test("the sitemap is XML with a urlset", async ({ request }) => {
    const response = await request.get("/sitemap/0.xml");
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toMatch(/<urlset[^>]*>/);
    expect(body).toContain("<loc>https://yebeyt.com/hafez/ghazal</loc>");
    const poems = await request.get("/sitemap/1.xml");
    expect(await poems.text()).toContain("<loc>https://yebeyt.com/hafez/ghazal/sh3</loc>");
  });

  test("nothing is asked of Ganjoor on load, and pressing play asks api.ganjoor.net", async ({ page }) => {
    const hosts: string[] = [];
    page.on("request", (request) => {
      const { hostname } = new URL(request.url());
      if (hostname.includes("ganjoor")) hosts.push(request.url());
    });
    let asked = "";
    await page.route("https://api.ganjoor.net/**", (route) => {
      asked = route.request().url();
      return route.fulfill({ json: [{ id: 1, audioArtist: "فریدون فرح‌اندوز", audioArtistUrl: "https://ganjoor.net/artist/ff", mp3Url: "https://i.ganjoor.net/a/none.mp3", inSyncWithText: true, audioOrder: 1 }], headers: { "access-control-allow-origin": "*" } });
    });
    await page.route("https://i.ganjoor.net/**", (route) => route.abort());
    await page.goto("/hafez/ghazal/sh3");
    await page.waitForLoadState("networkidle");
    expect(hosts).toEqual([]);
    await page.locator(".s-player-btn").click();
    await expect.poll(() => asked).toBe("https://api.ganjoor.net/api/ganjoor/poem/2132/recitations");
    await expect(page.getByTestId("player-voice")).toHaveText("با صدای فریدون فرح‌اندوز");
    await expect(page.getByTestId("player-voice").locator("a")).toHaveAttribute("href", "https://ganjoor.net/artist/ff");
  });

  test("says when there is no recitation and when it failed", async ({ page }) => {
    await page.route("https://api.ganjoor.net/**", (route) => route.fulfill({ json: [], headers: { "access-control-allow-origin": "*" } }));
    await page.goto("/hafez/ghazal/sh3");
    await page.locator(".s-player-btn").click();
    await expect(page.locator(".s-player-time")).toHaveText("این شعر هنوز خوانش نداره");
    await page.unroute("https://api.ganjoor.net/**");
    await page.route("https://api.ganjoor.net/**", (route) => route.abort());
    await page.reload();
    await page.locator(".s-player-btn").click();
    await expect(page.locator(".s-player-time")).toHaveText("خوانش باز نشد");
  });

  test("the phone bar of a poem points to it in the web app", async ({ page }) => {
    test.skip(!phone(page), "the bar is for phones");
    await page.goto("/hafez/ghazal/sh3");
    await expect(page.locator(".s-bar a")).toHaveAttribute("href", "https://app.yebeyt.com/poem/hafez/ghazal/sh3");
  });

  test("the links to the web app are the twin of the page", async ({ page }) => {
    await page.goto("/hafez/ghazal/sh3");
    await expect(page.locator('a[href="https://app.yebeyt.com/games/jigsaw?poem=/hafez/ghazal/sh3"]')).toHaveCount(1);
    await expect(page.locator('a[href="https://ganjoor.net/hafez/ghazal/sh3"]')).toHaveCount(1);
    await page.goto("/hafez");
    await expect(page.locator('a[href="https://app.yebeyt.com/games/misra?poet=hafez"]').first()).toBeVisible();
  });
});
