import { expect, test, type Page } from "@playwright/test";

const SEO_TITLE = "یه بیت · فال حافظ، شعر فارسی و بازی با شعر";
/** The pages of the web app the site links to (the home's buttons, the games, the search). */
const WEBAPP_PATHS = /^(|\/explore\/search|\/games|\/games\/(daily|jigsaw|poet|misra|book|match|listen)|\/games\/lobby\?game=(mosh|duel)|\/games\/jigsaw\?poem=\/[\w/-]+&c=\d+)$/;

const phone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;

test.describe("the home page without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("shows the H1, today's couplet and every answer", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("هر بیت،");
    await expect(page.locator(".s-today-poem")).toBeVisible();
    await expect(page.locator(".s-faq details")).toHaveCount(6);
    await expect(page.locator(".s-faq details").first()).toHaveAttribute("open", "");
    for (const answer of await page.locator(".s-faq p").all()) await expect(answer).toHaveText(/\S/);
    await expect(page.locator(".s-meaning p")).toHaveCount(1);
  });

  test("opens the menu on a phone and shows the same links", async ({ page }) => {
    test.skip(!phone(page), "the menu is for phones");
    await page.goto("/");
    const panel = page.locator(".s-menu-panel");
    await expect(panel).toBeHidden();
    await page.locator(".s-menu summary").click();
    await expect(panel).toBeVisible();
    await expect(panel.locator("a")).toHaveText(["فال حافظ", "شاعرها", "بازی‌ها", "دانلود", "روی وب باز کن"]);
  });

  test("opens a question", async ({ page }) => {
    await page.goto("/");
    const second = page.locator(".s-faq details").nth(1);
    await second.locator("summary").click();
    await expect(second).toHaveAttribute("open", "");
  });
});

test.describe("the pages", () => {
  for (const path of ["/", "/en", "/privacy", "/en/support"]) {
    test(`${path} has no horizontal scroll`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("load");
      const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect(scroll).toBeLessThanOrEqual(client);
    });
  }

  test("the bottom bar is only on a phone", async ({ page }) => {
    await page.goto("/");
    const bar = page.locator(".s-bar");
    if (phone(page)) {
      await expect(bar).toBeVisible();
      await expect(bar.locator("a")).toHaveAttribute("href", "https://app.yebeyt.com");
    } else {
      await expect(bar).toBeHidden();
    }
  });

  test("the header is the desktop one on a desktop and the phone one on a phone", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".s-nav")).toBeVisible({ visible: !phone(page) });
    await expect(page.locator(".s-menu")).toBeVisible({ visible: phone(page) });
  });

  test("every link to the web app is a page of it we know", async ({ page }) => {
    await page.goto("/");
    const links = await page.locator('a[href^="https://app.yebeyt.com"], form[action^="https://app.yebeyt.com"]').evaluateAll((els) =>
      els.map((el) => el.getAttribute("href") ?? el.getAttribute("action") ?? ""),
    );
    expect(links.length).toBeGreaterThan(10);
    for (const href of links) expect(href.replace("https://app.yebeyt.com", "").replaceAll("&amp;", "&"), href).toMatch(WEBAPP_PATHS);
  });

  test("the search box is the web app's search", async ({ page }) => {
    await page.goto("/");
    const form = page.locator("form.s-search");
    await expect(form).toHaveAttribute("action", "https://app.yebeyt.com/explore/search");
    await expect(form).toHaveAttribute("method", "get");
    await expect(form.locator("input")).toHaveAttribute("name", "q");
  });

  test("the title is the SEO board's, with a canonical and the two languages", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(SEO_TITLE);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://yebeyt.com");
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", "https://yebeyt.com/en");
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(3);
  });

  test("the English home and the privacy page are in the new frame", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("h1")).toHaveText("Every couplet, a game.");
    await expect(page.locator(".s-header")).toBeVisible();
    await expect(page.locator(".s-footer")).toBeVisible();
    if (!phone(page)) await expect(page.locator(".s-nav")).toContainText("Poets");
    await page.goto("/privacy");
    await expect(page.locator(".s-header")).toBeVisible();
    await expect(page.locator(".s-footer")).toBeVisible();
    await expect(page.locator("h1")).toHaveText("حریم خصوصی");
    await page.goto("/en/privacy");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".s-footer")).toContainText("Privacy");
  });

  test("the hero picture has a fixed size and loads first; the ones below the fold are lazy", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator('img[src="/shots/Calm.webp"]').first();
    await expect(hero).toHaveAttribute("fetchpriority", "high");
    await expect(hero).toHaveAttribute("width", "540");
    await expect(hero).toHaveAttribute("height", "1169");
    for (const img of await page.locator(".s-feature-phone img, .s-download-phone img").all()) await expect(img).toHaveAttribute("loading", "lazy");
  });
});
