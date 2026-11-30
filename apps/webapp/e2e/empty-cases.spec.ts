import { expect, test } from "@playwright/test";
import { openAccountApp } from "./account";
import { openSignedIn } from "./friends";

// The cases nobody handled (slice «fix/empty-cases»): each says so and gives a way out, never a blank page or a spinner for ever.

test.describe("the empty cases", () => {
  test("a daily puzzle that can't be picked says so, with «دوباره», a jigsaw and the close button", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("beytDailyMissing", "1"));
    await openAccountApp(page, "/games/daily");
    await expect(page.getByRole("heading", { name: "معمای امروز هنوز نرسیده" })).toBeVisible();
    await expect(page.getByRole("button", { name: "دوباره" })).toBeVisible();
    await expect(page.getByRole("link", { name: "تا اون موقع یه جورچین بزن" })).toBeVisible();
    await expect(page.getByRole("button", { name: "بستن" })).toBeVisible();
  });

  test("a guest who says «بعداً» to the gate on my friends sees the guest card, not a spinner", async ({ page }) => {
    await openAccountApp(page, "/me/friends");
    const gate = page.getByRole("dialog", { name: /یه حساب لازمه/ });
    await expect(gate).toBeVisible();
    await gate.getByRole("button", { name: "بعداً" }).click();
    await expect(gate).toHaveCount(0);
    const card = page.getByTestId("guest-card");
    await expect(card).toBeVisible();
    await expect(card.getByRole("heading", { name: "پیام‌ها مال دوستاست" })).toBeVisible();
    await expect(card.getByRole("button", { name: "ادامه با اپل" })).toBeVisible();
    await expect(page.getByRole("status", { name: "یه لحظه…" })).toHaveCount(0);
    await card.getByRole("link", { name: "فعلاً نه" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("a game that isn't there says «این بازی پیدا نشد یا تموم شده» with a way to the games", async ({ page }) => {
    await openSignedIn(page, "/games/mosh/nothing");
    await expect(page.getByRole("heading", { name: "این بازی پیدا نشد یا تموم شده" })).toBeVisible();
    await expect(page.getByRole("button", { name: "بستن" })).toBeVisible();
    await page.getByRole("link", { name: "برو به بازی‌ها" }).click();
    await expect(page).toHaveURL(/\/games$/);
  });

  test("a book that isn't there says «این صفحه پیدا نشد» with «برو به خونه»", async ({ page }) => {
    await openAccountApp(page, "/explore/book/nope");
    await expect(page.getByRole("heading", { name: "این صفحه پیدا نشد" })).toBeVisible();
    await page.getByRole("link", { name: "برو به خونه" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("a search that finds nothing in a section repeats the words privately and offers the whole library's search", async ({ page }) => {
    await openAccountApp(page, "/explore/section/hafez/ghazal");
    await page.getByRole("searchbox").fill("زززز");
    const empty = page.getByTestId("empty-state");
    await expect(empty.getByRole("heading")).toContainText("«زززز» نیومده");
    await expect(empty).toHaveAttribute("data-feedback-private", "");
    await expect(empty).toContainText("شاید توی کتاب‌های دیگه‌ی");
    await expect(empty.getByRole("link", { name: "توی همه‌ی شعرها بگرد" })).toBeVisible();
  });
});
