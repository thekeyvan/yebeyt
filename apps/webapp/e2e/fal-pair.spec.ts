import { expect, test, type Page } from "@playwright/test";
import { openAccountApp } from "./account";
import { expectRightToLeftAndFits, openSignedIn } from "./friends";

// «فال با دوست» (W-fal-pair): the friend list, both holding with the other player on the fake socket (`beytLive`: she holds half a second after I do and keeps holding
// until I let go; the divan opens two seconds after both hold), the result, and the cards in the chat.

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/__screenshots__/web-fal-pair-${name}.png` });
const settled = (page: Page) => page.waitForTimeout(900);

test.beforeEach(async ({ page }, info) => {
  test.skip(!info.project.name.startsWith("chromium"), "one browser");
  await page.addInitScript(() => {
    sessionStorage.setItem("beytLive", "1");
    sessionStorage.setItem("beytFalPoem", "255");
  });
});

/** Holds the pair's ring with the mouse for `ms` and lets go. */
async function hold(page: Page, ms: number) {
  const box = (await page.getByTestId("fal-pair-ring").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

async function toTheFriends(page: Page) {
  await openSignedIn(page, "/explore");
  await page.getByTestId("fal").click();
  await expect(page.getByTestId("fal-intro")).toBeVisible();
  await page.getByTestId("fal-with-friend").click();
  await expect(page.getByTestId("fal-friend")).toBeVisible();
}

test("a guest asks for an account", async ({ page }) => {
  await openAccountApp(page, "/explore");
  await page.getByTestId("fal").click();
  await page.getByTestId("fal-with-friend").click();
  await expect(page.getByRole("dialog", { name: /فال گرفتن با دوستت/ })).toBeVisible();
  await expect(page.getByTestId("fal-friend")).toHaveCount(0);
});

test("lists only the friends who can play; «دعوت کن» waits for one", async ({ page }) => {
  await toTheFriends(page);
  await expectRightToLeftAndFits(page);
  const rows = page.locator("[data-testid^=fal-friend-]:not([data-testid=fal-friend-search])");
  await expect(rows).toHaveCount(3);
  await expect(page.getByTestId("fal-friend-yebeyt")).toHaveCount(0);
  await expect(page.getByTestId("fal-invite")).toBeDisabled();
  await settled(page);
  await shot(page, "friend-empty");
  await page.getByTestId("fal-friend-search").fill("کیا");
  await expect(rows).toHaveCount(1);
  await page.getByTestId("fal-friend-search").fill("");
  await page.getByTestId("fal-friend-sara.ghazal").click();
  await expect(page.getByTestId("fal-friend-sara.ghazal")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("fal-invite")).toBeEnabled();
  await settled(page);
  await shot(page, "friend");
});

test("the link makes a game for whoever opens it", async ({ page }) => {
  await toTheFriends(page);
  await page.getByTestId("fal-link").click();
  const made = page.waitForRequest((request) => request.url().endsWith("/api/v1/games") && request.method() === "POST");
  await expect(page.getByRole("button", { name: "کپی لینک" })).toHaveCount(0); // the game is made first, in a press of its own: the share then happens in the press
  await page.getByRole("button", { name: "لینک رو بساز" }).click();
  expect((await made).postDataJSON()).toEqual({ kind: "fal" });
  await expect(page.getByRole("button", { name: "کپی لینک" })).toBeEnabled();
  await expect(page.getByTestId("fal-wait-link")).toBeVisible();
  await page.getByTestId("fal-wait-link").click();
  await expect(page.getByTestId("fal-pair")).toBeVisible();
  await expect(page.getByTestId("fal-pair")).toContainText("منتظر دوستت…"); // nobody has come: the ring waits too
  await expect(page.getByTestId("fal-pair-ring")).toBeDisabled();
});

test("pair → result → the card in the chat", async ({ page }) => {
  await toTheFriends(page);
  await page.getByTestId("fal-friend-sara.ghazal").click();
  const made = page.waitForRequest((request) => request.url().endsWith("/api/v1/games") && request.method() === "POST");
  await page.getByTestId("fal-invite").click();
  expect((await made).postDataJSON()).toEqual({ kind: "fal", with: "sara.ghazal" });
  await expect(page.getByTestId("fal-pair")).toContainText("فال با سارا");
  await expect(page.getByTestId("fal-pair-ring")).toBeEnabled();
  await settled(page);

  // Let go early: both start again, nothing opens.
  await hold(page, 1200);
  await page.waitForTimeout(400);
  await expect(page.getByTestId("fal-result")).toHaveCount(0);
  await expect(page.getByTestId("fal-theirs")).toHaveAttribute("data-progress", /^0\.00$/);

  // Hold: hers fills half a second later; a picture of the rings on the way.
  const box = (await page.getByTestId("fal-pair-ring").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId("fal-theirs")).not.toHaveAttribute("data-progress", "0.00");
  await shot(page, "pair");
  await page.waitForTimeout(2000);
  await page.mouse.up();
  await expect(page.getByTestId("fal-result")).toBeVisible();
  await expect(page.getByTestId("fal-pair-faces")).toBeVisible();
  await expect(page.getByRole("heading", { name: "فال تو و سارا" })).toBeVisible();
  await expect(page.getByTestId("fal-couplet")).toContainText("یوسفِ گم‌گشته");
  await settled(page);
  await shot(page, "result");

  await page.getByTestId("fal-to-messages").click();
  await expect(page).toHaveURL(/\/messages\/sara\.ghazal$/);
  const card = page.locator("[data-testid^=fal-card-]:not([data-testid^=fal-card-open-])");
  await expect(card).toBeVisible();
  await expect(card).toContainText("فال تو و سارا");
  await settled(page);
  await shot(page, "chat-card");
  await page.locator("[data-testid^=fal-card-open-]").click();
  await expect(page).toHaveURL(/\/fal\/result\?path=/);
  await expect(page.getByTestId("fal-result")).toBeVisible();
  await expect(page.getByTestId("fal-pair-faces")).toHaveCount(0);
});

test("the fal is in the history", async ({ page }) => {
  await openSignedIn(page, "/fal/pair?game=fal1&with=sara.ghazal");
  await expect(page.getByTestId("fal-pair-ring")).toBeEnabled();
  await settled(page);
  await hold(page, 3200);
  await expect(page.getByTestId("fal-result")).toBeVisible();
  await page.goto("/fal/history");
  await expect(page.getByTestId("fal-row")).toHaveCount(1);
});

test("Aryan's invitation joins the game and opens it", async ({ page }) => {
  await openSignedIn(page, "/messages/aryan");
  const invite = page.locator("[data-testid^=fal-invite-]:not([data-testid^=fal-invite-go-])");
  await expect(invite).toBeVisible();
  await expect(invite).toContainText("آرین دعوتت کرد به فال دونفره");
  await settled(page);
  await shot(page, "invite-card");
  await page.locator("[data-testid^=fal-invite-go-]").click();
  await expect(page).toHaveURL(/\/fal\/pair\?game=fal2/);
  await expect(page.getByTestId("fal-pair")).toContainText("فال با آرین");
  await expect(page.getByTestId("fal-pair-ring")).toBeEnabled();
});

test("«فال دونفره بگیرید» in a new chat opens the game with that friend", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beytEmpty", "EmptyChatNew"));
  await openSignedIn(page, "/messages/sara.ghazal");
  await page.getByTestId("start-fal").click();
  await expect(page).toHaveURL(/\/fal\/pair\?with=sara\.ghazal/);
  await expect(page.getByTestId("fal-pair")).toContainText("فال با سارا");
});
