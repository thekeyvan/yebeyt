import { expect, type Page } from "@playwright/test";
import { openApp } from "./browse";

/** Opens «فال حافظ» from the کاوش card, on the fixed day, with nothing from the network (the fal is bundled); `poem` fixes the ghazal, `seed` keeps that many past fals first. */
export async function openFal(page: Page, { poem = 255, seed }: { poem?: number; seed?: number } = {}) {
  await page.addInitScript(
    ([number, count]) => {
      sessionStorage.setItem("beytFalPoem", String(number));
      if (count !== undefined) sessionStorage.setItem("beytSeedFals", String(count));
    },
    [poem, seed] as const,
  );
  await openApp(page, "/explore");
  await page.getByTestId("fal").click();
  await expect(page.getByTestId("fal-intro")).toBeVisible();
  // The cover rises from the bottom edge: the ring is pressed only once it has come up.
  await expect.poll(async () => (await page.getByTestId("fal-ring").boundingBox())!.y + 132, { message: "the cover has risen" }).toBeLessThanOrEqual(page.viewportSize()!.height);
}

/** Holds the ring for `ms` with the mouse and lets go. */
export async function holdRing(page: Page, ms: number) {
  const box = (await page.getByTestId("fal-ring").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

/** Holds the ring to the end: the result is up. */
export async function takeFal(page: Page) {
  await holdRing(page, 2400);
  await expect(page.getByTestId("fal-result")).toBeVisible();
}

/** Closes the reader that is over the fal (the fal's own × is under it, so the name alone would be two buttons). */
export async function closeReaderOverFal(page: Page) {
  await page.getByTestId("reader").getByRole("button", { name: "بستن", exact: true }).click();
  await expect(page.getByTestId("reader")).toHaveCount(0);
}
