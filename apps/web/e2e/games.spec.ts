import { expect, test } from "@playwright/test";

const ROUTES = [
  ["معمای امروز", "/games/daily"],
  ["جورچین بیت", "/games/jigsaw"],
  ["حدس شاعر", "/games/poet"],
  ["مصراع دوم", "/games/misra"],
  ["از کدوم کتاب؟", "/games/book"],
  ["معنی‌یاب", "/games/match"],
  ["گوش کن", "/games/listen"],
  ["مشاعره", "/games/lobby?game=mosh"],
  ["بازی رودررو", "/games/lobby?game=duel"],
] as const;

const content = async (page: import("@playwright/test").Page) => {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("بازی با شعر");
  await expect(page.locator(".s-daily .s-slots i").first()).toBeVisible();
  await expect(page.locator(".s-gcard")).toHaveCount(9);
  await expect(page.locator("#mosh")).toBeVisible();
  await expect(page.locator(".s-faq details")).toHaveCount(3);
};

test.describe("/games", () => {
  test("every card opens its route in the web app", async ({ page }) => {
    await page.goto("/games");
    for (const [name, path] of ROUTES) {
      await expect(page.locator(".s-gcard", { has: page.getByRole("heading", { name, exact: true }) })).toHaveAttribute("href", `https://app.yebeyt.com${path}`);
    }
    // Visible, not just present: a phone must still read that the two friends' games need an account.
    const lines = page.locator(".s-gcard .s-game-play");
    await expect(lines).toHaveCount(9);
    for (const line of await lines.all()) await expect(line).toBeVisible();
    await expect(lines.filter({ hasText: "روی وب، با حساب" })).toHaveCount(2);
    await expect(lines.filter({ hasText: "روی وب بازی کن" })).toHaveCount(7);
  });

  test("today's puzzle button and the مشاعره button go to the web app", async ({ page }) => {
    await page.goto("/games");
    await expect(page.getByRole("link", { name: "همین‌جا حلش کن" })).toHaveAttribute("href", "https://app.yebeyt.com/games/daily");
    await expect(page.locator("#mosh").getByRole("link", { name: "روی وب" })).toHaveAttribute("href", "https://app.yebeyt.com/games/lobby?game=mosh");
  });

  test("has the title, the canonical address and «بازی‌ها» current in the header", async ({ page }) => {
    await page.goto("/games");
    await expect(page).toHaveTitle("بازی با شعر: جورچین بیت، مشاعره و حدس شاعر · یه بیت");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/games$/);
    await expect(page.locator('.s-nav a[aria-current="page"]')).toHaveText("بازی‌ها");
    await expect(page.locator(".s-crumbs")).toContainText("بازی‌ها");
  });

  test("the home's «با دوستات» card lands on the band", async ({ page }) => {
    await page.goto("/games#mosh");
    await expect(page.locator("#mosh")).toBeInViewport();
  });

  test("has one H1 and every part", async ({ page }) => {
    await page.goto("/games");
    await content(page);
  });

  test("has no horizontal scroll", async ({ page }) => {
    await page.goto("/games");
    await page.waitForLoadState("load");
    const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    expect(scroll).toBeLessThanOrEqual(client);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("shows everything", async ({ page }) => {
      await page.goto("/games");
      await content(page);
      for (const answer of await page.locator(".s-faq p").all()) await expect(answer).toHaveText(/\S/);
    });
  });
});
