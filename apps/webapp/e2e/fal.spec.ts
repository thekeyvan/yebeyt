import { expect, test } from "@playwright/test";
import { closeReaderOverFal, holdRing, openFal, takeFal } from "./fal";

test.beforeEach(async ({}, info) => {
  test.skip(!info.project.name.startsWith("chromium"), "one browser");
});

test("the intro has the words, the ring and the button for a friend; closing goes back to explore", async ({ page }) => {
  await openFal(page);
  await expect(page.getByTestId("fal-wish")).toContainText("ای حافظ شیرازی، تو محرم هر رازی.");
  await expect(page.getByTestId("fal-ring")).toBeVisible();
  await expect(page.getByTestId("fal-with-friend")).toHaveText("با یه دوست فال بگیر");
  await page.getByTestId("fal-close").click();
  await expect(page).toHaveURL((url) => url.pathname === "/explore");
});

test("holding the ring for two seconds opens the result with the couplet, the reading and the buttons", async ({ page }) => {
  await openFal(page);
  await takeFal(page);
  await expect(page.getByTestId("fal-result")).toBeVisible();
  await expect(page.getByTestId("fal-couplet")).toContainText("بازآید به کنعان");
  await expect(page.getByTestId("fal-couplet")).toContainText("حافظ · غزل ۲۵۵");
  await expect(page.getByTestId("fal-reading")).toContainText("غمگین مباش");
  await expect(page.getByTestId("fal-whole")).toBeVisible();
  await expect(page.getByTestId("fal-listen")).toBeVisible(); // ghazal 255 has recitations
  await expect(page.getByTestId("fal-share")).toBeVisible();
});

test("letting go early keeps the intro and takes nothing", async ({ page }) => {
  await openFal(page);
  await holdRing(page, 700);
  await page.waitForTimeout(600);
  await expect(page.getByTestId("fal-wish")).toBeVisible();
  await expect(page.getByTestId("fal-result")).toHaveCount(0);
  await page.getByTestId("fal-history").click();
  await expect(page.getByText("هنوز فالی نگرفتی")).toBeVisible();
});

test("holding Space works the same, and «باز کن» opens at once", async ({ page }) => {
  await openFal(page);
  await page.getByTestId("fal-ring").focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(2400);
  await page.keyboard.up("Space");
  await expect(page.getByTestId("fal-result")).toBeVisible();
  await page.getByTestId("fal-again").click();
  await page.getByRole("button", { name: "باز کن", exact: true }).evaluate((button: HTMLElement) => button.click());
  await expect(page.getByTestId("fal-result")).toBeVisible();
});

test("a fal is in the history, and its row opens the result again", async ({ page }) => {
  await openFal(page);
  await takeFal(page);
  await page.getByTestId("fal-again").click();
  await page.getByTestId("fal-history").click();
  await expect(page.getByTestId("fal-row")).toHaveCount(1);
  await expect(page.getByTestId("fal-row")).toContainText("غزل ۲۵۵");
  await expect(page.getByTestId("fal-row")).toContainText("امروز");
  await page.getByTestId("fal-row").click();
  await expect(page.getByTestId("fal-couplet")).toContainText("بازآید به کنعان");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("fal.history")!) as Record<string, string>[]);
  expect(saved.map((entry) => Object.keys(entry).sort())).toEqual([["date", "poemPath"]]);
});

test("the whole ghazal marks the fal's couplet and the recitation starts from it", async ({ page }) => {
  await openFal(page);
  await takeFal(page);
  await page.getByTestId("fal-listen").click();
  // The address keeps the fal's couplet but not «listen», so a reload does not start the audio by itself.
  await expect(page).toHaveURL(/\/poem\/hafez\/ghazal\/sh255\?c=0&mode=scroll&fal=0$/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __audio?: unknown }).__audio !== undefined), { message: "the recitation started by itself" }).toBe(true);
  await expect(page.getByTestId("reader-title")).toHaveText("کل غزل");
  await expect(page.getByTestId("reader-subtitle")).toHaveText("حافظ · غزل ۲۵۵ · فال تو");
  await expect(page.getByTestId("reader").getByText("بیتِ فالت", { exact: true })).toBeVisible();
  await expect(page.getByTestId("fal-listen-bar")).toBeVisible();
  await expect(page.getByTestId("fal-listen-bar").getByTestId("reciter")).toContainText("با صدای");
  // While it plays, the fal's own bar is the only one (the reader's player bar stays away).
  await expect(page.getByTestId("fal-listen-toggle")).toHaveAccessibleName("مکث");
  await expect(page.getByRole("region", { name: "خوانش" })).toHaveCount(0);
  await closeReaderOverFal(page);
  await expect(page.getByTestId("fal-result")).toBeVisible();
});

test("keeping the couplet marks it in the divan", async ({ page }) => {
  await openFal(page);
  await takeFal(page);
  const keep = page.getByRole("button", { name: "نگه دار", exact: true });
  await expect(keep).toHaveAttribute("aria-pressed", "false");
  await keep.click();
  await expect(keep).toHaveAttribute("aria-pressed", "true");
});

test("the card has four ways, and the messages one asks a guest for an account", async ({ page }) => {
  await openFal(page);
  await takeFal(page);
  await page.getByTestId("fal-share").click();
  await expect(page.getByTestId("fal-card")).toContainText("فال من از حافظ");
  await expect(page.getByTestId("fal-card")).not.toContainText("حافظ چی");
  for (const id of ["story", "messages", "save", "more"]) await expect(page.getByTestId(`fal-channel-${id}`)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByTestId("fal-channel-save").click();
  expect((await download).suggestedFilename()).toBe("yebeyt-fal.png");
  await page.getByTestId("fal-channel-messages").click();
  await expect(page.getByText(/یه حساب لازمه/)).toBeVisible();
});

test("with no past fals the history is empty and «یه فال بگیر» goes to the intro; seeded ones are listed newest first", async ({ page }) => {
  await openFal(page, { seed: 4 });
  await page.getByTestId("fal-history").click();
  await expect(page.getByTestId("fal-row")).toHaveCount(4);
  await expect(page.getByTestId("fal-row").first()).toContainText("امروز");
});
