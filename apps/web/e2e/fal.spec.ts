import { expect, test, type Page } from "@playwright/test";

const phone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;
/** The fal draws its number in the browser; the tests ask for ghazal 255 whatever it drew. */
const fixed = (page: Page, n = 255) => page.route(/\/api\/fal\/\d+$/, (route) => route.continue({ url: new URL(`/api/fal/${n}`, route.request().url()).href }));
const ring = (page: Page) => page.getByRole("button", { name: "۲ ثانیه نگه دار تا فالت باز شه" });
const result = (page: Page) => page.getByRole("heading", { name: "فال تو" });
/** The page, hydrated: a press before React has attached its handlers would not count. */
const open = async (page: Page) => {
  await page.goto("/fal");
  await page.waitForLoadState("networkidle");
};
const noScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

async function mouseHold(page: Page, ms: number) {
  await ring(page).scrollIntoViewIfNeeded();
  const box = (await ring(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
}

test("the page has its title, description, picture and structured data", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle("فال حافظ آنلاین با معنی و خوانش · یه بیت");
  const description = (await page.locator('meta[name="description"]').getAttribute("content"))!;
  expect(description.length).toBeGreaterThanOrEqual(120);
  expect(description.length).toBeLessThanOrEqual(155);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://yebeyt.com/fal");
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator(".s-nav a[aria-current=page]")).toHaveText("فال حافظ");
  const types = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((text) => [JSON.parse(text)].flat().map((item) => item["@type"]));
  expect(types).toEqual(["WebSite", "Organization", "BreadcrumbList", "FAQPage"]);
  expect(await noScroll(page)).toBe(true);
  const og = await page.request.get((await page.locator('meta[property="og:image"]').getAttribute("content"))!.replace("https://yebeyt.com", ""));
  expect(og.headers()["content-type"]).toBe("image/png");
});

test("holding the ring with the mouse for two seconds opens the fal, and nothing is kept", async ({ page }) => {
  await fixed(page);
  await open(page);
  const before = await page.evaluate(() => history.length);
  await mouseHold(page, 2400);
  await page.mouse.up();
  await expect(result(page)).toBeVisible();
  await expect(result(page)).toBeFocused();
  await expect(page.locator(".s-fal-rhead span")).toHaveText("امروز · غزل ۲۵۵");
  await expect(page.locator(".s-fal-couplet")).toContainText("یوسفِ گم‌گشته بازآید به کنعان");
  await expect(page.locator(".s-fal-reading h3")).toHaveText("حافظ چی می‌گه؟");
  await expect(page.getByRole("link", { name: "کل غزل و خوانش" })).toHaveAttribute("href", "/hafez/ghazal/sh255");
  await expect(page.getByRole("status")).toHaveText("فالت باز شد: غزل ۲۵۵");
  expect(new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash).toBe("/fal");
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie, history.length])).toEqual([0, 0, "", before]);
  expect(await noScroll(page)).toBe(true);
  expect((await page.context().cookies()).length).toBe(0);
});

test("letting go before two seconds starts over", async ({ page }) => {
  await fixed(page);
  await open(page);
  await mouseHold(page, 1000);
  await expect(page.locator(".s-ring circle")).toHaveCount(2);
  await page.mouse.up();
  await page.waitForTimeout(1500);
  await expect(result(page)).toHaveCount(0);
  // At rest the amber arc is not drawn at all (a round cap would leave a dot at 12 o'clock).
  await expect(page.locator(".s-ring circle")).toHaveCount(1);
});

test("leaving the ring while holding starts over", async ({ page }) => {
  await fixed(page);
  await open(page);
  await ring(page).scrollIntoViewIfNeeded();
  const box = (await ring(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await page.mouse.move(box.x + box.width / 2, box.y - 80);
  await page.waitForTimeout(2000);
  await page.mouse.up();
  await expect(result(page)).toHaveCount(0);
});

test("holding Space or Enter for two seconds opens the fal; letting go early does not", async ({ page }) => {
  await fixed(page);
  await open(page);
  await ring(page).focus();
  await page.keyboard.down("Enter");
  await page.waitForTimeout(1000);
  await page.keyboard.up("Enter");
  await page.waitForTimeout(1500);
  await expect(result(page)).toHaveCount(0);
  await page.keyboard.down("Space");
  await page.keyboard.down("Space");
  await page.waitForTimeout(2400);
  await page.keyboard.up("Space");
  await expect(result(page)).toBeVisible();
});

test("there is one h1 before and after a fal", async ({ page }) => {
  await fixed(page);
  await open(page);
  await expect(page.locator("h1")).toHaveCount(1);
  await mouseHold(page, 2400);
  await page.mouse.up();
  await expect(result(page)).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("فال حافظ");
});

test("a click from assistive technology opens the fal at once; a mouse click does not", async ({ page }) => {
  await fixed(page);
  await open(page);
  await ring(page).scrollIntoViewIfNeeded();
  await ring(page).click();
  await page.waitForTimeout(600);
  await expect(result(page)).toHaveCount(0);
  await ring(page).dispatchEvent("click", { detail: 0 });
  await expect(result(page)).toBeVisible();
});

test("a touch hold opens the fal and a short one does not", async ({ page }) => {
  await fixed(page);
  await open(page);
  const touch = { pointerType: "touch", isPrimary: true, button: 0, pointerId: 7 };
  await ring(page).dispatchEvent("pointerdown", touch);
  await page.waitForTimeout(800);
  await ring(page).dispatchEvent("pointercancel", touch);
  await page.waitForTimeout(1500);
  await expect(result(page)).toHaveCount(0);
  await ring(page).dispatchEvent("pointerdown", touch);
  await page.waitForTimeout(2400);
  await expect(result(page)).toBeVisible();
});

test("a real finger holds the ring on a phone", async ({ page, browserName }) => {
  test.skip(!phone(page) || browserName !== "chromium", "touchscreen taps are only a press, not a hold, in Playwright; the pointer events above cover the rest");
  await fixed(page);
  await open(page);
  await expect(ring(page)).toHaveCSS("touch-action", "none");
  await expect(ring(page)).toHaveCSS("user-select", "none");
});

test("«یه نیت دیگه» brings the ring back with the focus on it", async ({ page }) => {
  await fixed(page);
  await open(page);
  await mouseHold(page, 2400);
  await page.mouse.up();
  await page.getByRole("button", { name: "یه نیت دیگه" }).click();
  await expect(ring(page)).toBeFocused();
  await expect(page.locator("h1")).toHaveText("فال حافظ");
  await expect(result(page)).toHaveCount(0);
});

test("a fal that cannot be opened says so and tries again", async ({ page }) => {
  let fail = true;
  await page.route(/\/api\/fal\/\d+$/, (route) => (fail ? route.fulfill({ status: 500, body: "no" }) : route.continue({ url: new URL("/api/fal/3", route.request().url()).href })));
  await open(page);
  await mouseHold(page, 2400);
  await page.mouse.up();
  await expect(page.getByText("فال باز نشد").first()).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "دوباره" }).click();
  await expect(result(page)).toBeVisible();
  await expect(page.locator(".s-fal-rhead span")).toHaveText("امروز · غزل ۳");
});

test("the card is shared as a file where the browser can, else two downloads are offered", async ({ page }) => {
  await fixed(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", { value: (data: ShareData) => ((window as unknown as { shared: ShareData }).shared = data) && Promise.resolve(), configurable: true });
  });
  await open(page);
  const prefetched = page.waitForResponse((response) => response.url().endsWith("/api/fal/255/story.png"));
  await mouseHold(page, 2400);
  await page.mouse.up();
  await prefetched;
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "کارتش رو بفرست" }).click();
  const shared = await page.evaluate(() => {
    const data = (window as unknown as { shared: ShareData }).shared;
    return { text: data.text, files: data.files?.map((file) => [file.type, file.name]) };
  });
  expect(shared).toEqual({ text: "فال حافظ من · yebeyt.com/fal", files: [["image/png", "fal-255.png"]] });
});

test("without file sharing the sheet offers the story and the post picture", async ({ page }) => {
  await fixed(page);
  await page.addInitScript(() => Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }));
  await open(page);
  await mouseHold(page, 2400);
  await page.mouse.up();
  await page.getByRole("button", { name: "کارتش رو بفرست" }).click();
  const story = page.getByRole("link", { name: "عکس استوری" });
  await expect(story).toHaveAttribute("download", /.+/);
  await expect(story).toHaveAttribute("href", "/api/fal/255/story.png");
  await expect(page.getByRole("link", { name: "عکس پست" })).toHaveAttribute("href", "/api/fal/255/card.png");
  await page.keyboard.press("Escape");
  await expect(story).toHaveCount(0);
  await expect(page.getByRole("button", { name: "کارتش رو بفرست" })).toBeFocused();
});

test("on a phone the history card shows after a fal, and three questions of four", async ({ page }) => {
  await fixed(page);
  await open(page);
  await expect(page.locator(".s-fal-faq details:visible")).toHaveCount(phone(page) ? 3 : 4);
  await expect(page.locator(".s-fal-history")).toBeHidden();
  await mouseHold(page, 2400);
  await page.mouse.up();
  await expect(page.locator(".s-fal-history")).toBeVisible({ visible: phone(page) });
  expect(await noScroll(page)).toBe(true);
});

test("the cards are PNGs of the right size", async ({ request }) => {
  for (const [file, width, height] of [["story", 1080, 1920], ["card", 1200, 630]] as const) {
    const response = await request.get(`/api/fal/255/${file}.png`);
    expect(response.status()).toBe(200);
    expect(response.headers()["x-robots-tag"]).toBe("noindex");
    const body = await response.body();
    expect([body.readUInt32BE(16), body.readUInt32BE(20)]).toEqual([width, height]);
  }
  expect((await request.get("/api/fal/496")).status()).toBe(404);
  expect((await request.get("/api/fal/0/card.png")).status()).toBe(404);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the page says it needs JavaScript and still has the steps and every answer", async ({ page }) => {
    await open(page);
    await expect(page.locator("h1")).toHaveText("فال حافظ");
    await expect(page.locator(".s-fal-noscript")).toContainText("فال روی این صفحه جاوااسکریپت لازم داره؛ غزل‌های حافظ رو از اینجا بخون");
    await expect(page.locator(".s-fal-noscript a")).toHaveAttribute("href", "/hafez/ghazal");
    await expect(page.locator(".s-fal-steps li")).toHaveCount(3);
    await expect(page.locator(".s-fal-faq details p")).toHaveCount(4);
    await expect(page.locator(".s-top li")).toHaveCount(8);
    expect(await noScroll(page)).toBe(true);
  });
});
