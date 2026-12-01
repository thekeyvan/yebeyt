import { test, type Page } from "@playwright/test";
import { openSignedIn } from "./friends";

// Screenshots of inviting to a game at the small phone (not committed: e2e/__screenshots__ is ignored).
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/__screenshots__/game-invite-${name}.png` });
const settled = (page: Page) => page.waitForTimeout(900);

test.beforeEach(async ({}, info) => {
  const { width, height } = info.project.use.viewport!;
  test.skip(!info.project.name.startsWith("chromium") || !(width === 375 && height === 667), "one browser, the small phone");
});

test("the lobby with nobody picked, the link step, the picker and the waiting screen", async ({ page }) => {
  await openSignedIn(page, "/games");
  await page.getByTestId("mosh-card").waitFor();
  await page.getByTestId("new-friend-game").click();
  await page.getByTestId("lobby-person-sara.ghazal").getByText("سارا").waitFor();
  await settled(page);
  await shot(page, "lobby-make-link");
  await page.getByTestId("lobby-create").click();
  await page.getByRole("dialog", { name: "کی رو دعوت کنی؟" }).getByRole("searchbox").waitFor();
  await settled(page);
  await shot(page, "lobby-picker");
  await page.getByRole("dialog", { name: "کی رو دعوت کنی؟" }).getByRole("searchbox").fill("sara");
  await page.getByTestId("pick-sara.ghazal").click();
  await page.getByTestId("game-invite").waitFor();
  await page.getByTestId("invite-kian_k").click();
  await page.getByTestId("invite-kian_k").getByText("دعوت شد").waitFor();
  await settled(page);
  await shot(page, "waiting");
});

test("the link of a game", async ({ page }) => {
  await openSignedIn(page, "/g/FULL");
  await page.getByRole("heading", { name: "یکی دیگه زودتر اومده" }).waitFor();
  await settled(page);
  await shot(page, "link-full");
  await page.goto("/g/D0NE");
  await page.getByRole("heading", { name: "این بازی پیدا نشد یا تموم شده" }).waitFor();
  await settled(page);
  await shot(page, "link-over");
  await page.goto("/g/7KQ3");
  await page.getByTestId("mosh").waitFor();
  await settled(page);
  await shot(page, "link-joined");
});
