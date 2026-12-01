import { expect, test, type Page } from "@playwright/test";
import { newId, openAccountApp, signInAs } from "./account";
import { expectRightToLeftAndFits, openSignedIn } from "./friends";
import { toasts } from "./me";

const gate = (page: Page) => page.getByRole("dialog", { name: /یه حساب لازمه/ });
const posts = (page: Page, suffix: string) => {
  const seen: string[] = [];
  page.on("request", (request) => request.method() === "POST" && request.url().endsWith(suffix) && seen.push(request.postData() ?? ""));
  return seen;
};
/** What the page's copy button put on the clipboard (the browsers here have no clipboard permission, so `writeText` is swapped for a note). */
const noteClipboard = (page: Page) =>
  page.evaluate(() => {
    const copied: string[] = [];
    (window as unknown as { __copied: string[] }).__copied = copied;
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => void copied.push(text) }, configurable: true });
  });
const copied = (page: Page) => page.evaluate(() => (window as unknown as { __copied: string[] }).__copied);

test.describe("inviting someone to a new game", () => {
  test("«بساز و دعوت کن» with nobody picked asks who first, and makes the game once someone is", async ({ page }) => {
    await openSignedIn(page, "/games/lobby");
    await expect(page.getByTestId("lobby-person-sara.ghazal")).toHaveAttribute("aria-pressed", "false");
    const made = posts(page, "/api/v1/games");
    await page.getByTestId("lobby-create").click();
    const sheet = page.getByRole("dialog", { name: "کی رو دعوت کنی؟" });
    await expect(sheet).toBeVisible();
    expect(made).toEqual([]); // nothing was made for nobody
    await sheet.getByRole("searchbox").fill("sara");
    await sheet.getByTestId("pick-sara.ghazal").click();
    await expect(page).toHaveURL(/\/games\/mosh\/new-mosh$/);
    expect(made.map((body) => JSON.parse(body))).toEqual([{ kind: "mosh", turnSeconds: 86_400, invite: ["sara.ghazal"] }]);
  });

  test("with somebody picked it makes the game at once", async ({ page }) => {
    await openSignedIn(page, "/games/lobby?game=duel");
    await page.getByTestId("lobby-person-kian_k").click();
    await page.getByTestId("lobby-create").click();
    await expect(page).toHaveURL(/\/games\/duel\/new-duel$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("the waiting screen invites more people with the game's card, and has the link to share", async ({ page }) => {
    // Opened inside the app (the games tab's button), so the game replaces the lobby over the tab and the page remembers who was invited in it.
    await openSignedIn(page, "/games");
    await expect(page.getByTestId("mosh-card")).toBeVisible();
    await page.getByTestId("new-friend-game").click();
    await page.getByTestId("lobby-person-sara.ghazal").click();
    await page.getByTestId("lobby-create").click();
    await expect(page.getByTestId("mosh-waiting")).toContainText("منتظر دوستت…");
    const block = page.getByTestId("game-invite");
    await expect(block).toBeVisible();
    await expect(page.getByTestId("invite-person-sara.ghazal")).toHaveCount(0); // she was invited in the lobby
    await expect(page.getByTestId("invite-person-yebeyt")).toHaveCount(0);
    await expect(block.getByTestId("share-links")).toBeVisible();
    await expectRightToLeftAndFits(page);

    const invited = posts(page, "/api/v1/games/new-mosh/invite");
    await page.getByTestId("invite-kian_k").click();
    await expect(page.getByTestId("invite-kian_k")).toHaveText("دعوت شد");
    await expect(page.getByTestId("invite-kian_k")).toBeDisabled();
    expect(invited.map((body) => JSON.parse(body))).toEqual([{ invite: ["kian_k"] }]);

    // «بیشتر» finds anybody and invites them when they are chosen.
    await page.getByTestId("invite-more").click();
    const sheet = page.getByRole("dialog", { name: "کی رو دعوت کنی؟" });
    await sheet.getByRole("searchbox").fill("aryan");
    await sheet.getByTestId("invite-pick-aryan").click();
    await expect(page.getByTestId("invite-aryan")).toHaveText("دعوت شد");
    expect(invited.map((body) => JSON.parse(body)).at(-1)).toEqual({ invite: ["aryan"] });

    // The card is in Kian's chat.
    await page.goto("/messages/kian_k");
    await expect(page.getByText("دعوتش کردی به مشاعره")).toBeVisible();
  });

  test("a رودررو that waits has the same block", async ({ page }) => {
    await openSignedIn(page, "/games/lobby?game=duel&with=sara.ghazal");
    await page.getByTestId("lobby-create").click();
    await expect(page.getByTestId("duel-waiting")).toHaveText("منتظر دوستت…");
    await expect(page.getByTestId("game-invite")).toBeVisible();
    await page.getByTestId("invite-mahsa.m").click();
    await expect(page.getByTestId("invite-mahsa.m")).toHaveText("دعوت شد");
  });
});

test.describe("sharing the link of a game", () => {
  test("the lobby has «لینک رو بساز» first; one press makes the game, and the buttons then copy in the press", async ({ page }) => {
    await openSignedIn(page, "/games/lobby");
    await expect(page.getByTestId("lobby-person-sara.ghazal")).toBeVisible();
    await noteClipboard(page);
    await expect(page.getByTestId("copy-link")).toHaveCount(0);
    const made = posts(page, "/api/v1/games");
    await page.getByTestId("make-link").click();
    await expect(page.getByTestId("lobby-link")).toHaveText("yebeyt.com/g/M4R9");
    expect(made).toHaveLength(1);
    await page.getByTestId("copy-link").click();
    await expect.poll(() => copied(page)).toEqual(["https://yebeyt.com/g/M4R9"]);
    await expect(toasts(page).getByText("کپی شد")).toBeVisible();
    // The game is made: the button goes to it with no second one.
    await page.getByTestId("lobby-person-sara.ghazal").click();
    await page.getByTestId("lobby-create").click();
    await expect(page).toHaveURL(/\/games\/mosh\/new-mosh$/);
    expect(made).toHaveLength(1);
  });

  test("the waiting screen's row shares at once", async ({ page }) => {
    await openSignedIn(page, "/games/lobby?game=mosh&with=sara.ghazal");
    await page.getByTestId("lobby-create").click();
    await expect(page.getByTestId("game-invite")).toBeVisible();
    await noteClipboard(page);
    await page.getByTestId("copy-link").click();
    await expect.poll(() => copied(page)).toEqual(["https://yebeyt.com/g/M4R9"]);
  });

  test("the link game of the فال دونفره has «لینک رو بساز» too", async ({ page }) => {
    await openSignedIn(page, "/fal");
    await page.getByTestId("fal-with-friend").click();
    await page.getByTestId("fal-link").click();
    await expect(page.getByTestId("copy-link")).toHaveCount(0);
    await page.getByTestId("make-link").click();
    await expect(page.getByTestId("copy-link")).toBeEnabled();
  });
});

test.describe("opening the link of a game: /g/<code>", () => {
  test("joins the game by its code and opens it", async ({ page }) => {
    const joined = posts(page, "/api/v1/games/by-code/7KQ3/join");
    await openSignedIn(page, "/g/7KQ3");
    await expect(page).toHaveURL(/\/games\/mosh\/g1$/);
    await expect(page.getByTestId("mosh").getByText("مشاعره با سارا")).toBeVisible();
    expect(joined).toHaveLength(1);
  });

  test("opens a رودررو and a فال دونفره by their kind", async ({ page }) => {
    await openSignedIn(page, "/g/D4EL");
    await expect(page).toHaveURL(/\/games\/duel\/d1$/);
    await page.goto("/g/F4L2");
    await expect(page).toHaveURL(/\/fal\/pair\?game=fal2$/);
  });

  test("a game that is over, one that is full and a bad code say so", async ({ page }) => {
    await openSignedIn(page, "/g/ZZZZ");
    await expect(page.getByRole("heading", { name: "این بازی پیدا نشد یا تموم شده" })).toBeVisible();
    await page.goto("/g/D0NE");
    await expect(page.getByRole("heading", { name: "این بازی پیدا نشد یا تموم شده" })).toBeVisible();
    await page.goto("/g/FULL");
    await expect(page.getByRole("heading", { name: "یکی دیگه زودتر اومده" })).toBeVisible();
    expect((await page.goto("/g/ABCDE"))?.status()).toBe(404);
  });

  test("a guest gets the gate, and the game opens after the sign-in", async ({ page }) => {
    await openAccountApp(page, "/g/7KQ3");
    await expect(gate(page)).toBeVisible();
    await signInAs(page, { id: newId(), username: "niloofar" });
    await expect(page).toHaveURL(/\/games\/mosh\/g1$/);
  });

  test("a link in a chat joins it over the chat, and closing goes back", async ({ page }) => {
    await openSignedIn(page, "/messages/sara.ghazal");
    await page.getByTestId("composer").fill("بیا مشاعره کنیم · https://yebeyt.com/g/7KQ3");
    await page.getByTestId("send").click();
    await page.getByTestId("game-link-in-chat").click();
    await expect(page).toHaveURL(/\/games\/mosh\/g1$/);
    await page.getByRole("button", { name: "بستن" }).click();
    await expect(page).toHaveURL(/\/messages\/sara\.ghazal$/);
  });
});
