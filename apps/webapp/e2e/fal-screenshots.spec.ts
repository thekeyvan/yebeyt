import { test, type Page } from "@playwright/test";
import { closeReaderOverFal, openFal } from "./fal";

// Screenshots of every board of the fal at the phone size (not committed: e2e/__screenshots__ is ignored).
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/__screenshots__/web-fal-${name}.png` });
const settled = (page: Page) => page.waitForTimeout(900);

test.beforeEach(async ({}, info) => {
  const { width, height } = info.project.use.viewport!;
  test.skip(!info.project.name.startsWith("chromium") || !(width === 375 && height === 667), "one browser, the small phone");
});

test("intro, opening, result, the whole ghazal, the card and the history", async ({ page }) => {
  await openFal(page, { seed: 4 });
  await settled(page);
  await shot(page, "intro");
  const box = (await page.getByTestId("fal-ring").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1400);
  await shot(page, "opening");
  await page.waitForTimeout(1000);
  await page.mouse.up();
  await page.getByTestId("fal-result").waitFor();
  await settled(page);
  await shot(page, "result");
  await page.getByTestId("fal-listen").click();
  await page.getByTestId("fal-listen-bar").waitFor();
  await settled(page);
  await shot(page, "ghazal");
  await closeReaderOverFal(page);
  await page.getByTestId("fal-share").click();
  await page.getByTestId("fal-card").waitFor();
  await settled(page);
  await shot(page, "share");
  await page.goto("/fal/history");
  await page.getByTestId("fal-row").first().waitFor();
  await settled(page);
  await shot(page, "history");
});

test("the history with no fal yet", async ({ page }) => {
  await openFal(page);
  await page.getByTestId("fal-history").click();
  await page.getByText("هنوز فالی نگرفتی").waitFor();
  await settled(page);
  await shot(page, "history-empty");
});
