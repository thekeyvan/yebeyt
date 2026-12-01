import { expect, test, type Page } from "@playwright/test";
import { ask, newId, noSidewaysScroll, openAccountApp, openOnboarding, sessionCookies, signInAs } from "./account";
import { fakeLive } from "./messages";
import { openSettings, signInFromProfile, toasts } from "./me";

const shots = "/Users/saina/Library/Application Support/Claude/side-session-notes/local_c0d43f89-d610-46c1-8184-09693f2d533f/screens/account-linking/web";
/** The picture of a sheet is taken once it has stopped rising. */
const settled = (page: Page) => page.waitForTimeout(900);
const shot = (page: Page, name: string) => page.screenshot({ path: `${shots}/${page.viewportSize()!.width}-${name}.png` });

test.beforeEach(({}, info) => test.skip(!info.project.name.startsWith("chromium") || ![375, 390].includes(info.project.use.viewport!.width), "one browser, the two phones"));

/** Opens the settings of a signed-in account; `identities` is the phone's `-beytIdentities`. */
async function settings(page: Page, identities?: "apple" | "google" | "both", account: Parameters<typeof signInAs>[1] = {}) {
  await page.addInitScript((value) => value && sessionStorage.setItem("beytIdentities", value), identities);
  await openAccountApp(page, "/me");
  await signInFromProfile(page, { id: newId(), username: "niloofar", ...account });
  await openSettings(page);
}
const link = (page: Page, spec: object) => page.evaluate((one) => (window as unknown as { beytLink: (spec: unknown) => Promise<void> }).beytLink(one), spec);
const identity = (page: Page, provider: string) => page.getByTestId(`identity-${provider}`);

test("one linked sign-in: its email, the other one waiting to be linked, nothing to unlink", async ({ page }) => {
  await settings(page, "apple");
  await expect(page.getByRole("group", { name: "حساب‌های وصل" })).toBeVisible();
  await expect(identity(page, "apple")).toContainText("مخفی (اپل)");
  await expect(identity(page, "google")).toContainText("وصل نیست");
  await expect(page.getByTestId("link-google")).toBeVisible();
  await expect(page.getByTestId("unlink-apple")).toHaveCount(0);
  await expect(page.getByTestId("unlink-google")).toHaveCount(0);
  await expect(page.getByTestId("identity-email-apple")).toHaveAttribute("data-feedback-private", "");
  await page.getByRole("group", { name: "حساب‌های وصل" }).evaluate((element) => element.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(3000); // the toast goes
  expect(await noSidewaysScroll(page)).toBe(true);
  await shot(page, "section-one");
});

test("linking the other one gives two rows with «جدا کن» on each; unlinking asks first, and the last one cannot go", async ({ page }) => {
  await settings(page, "apple");
  await link(page, { provider: "google", email: "niloofar@gmail.com" });
  await expect(toasts(page)).toContainText("وصل شد");
  await expect(identity(page, "google")).toContainText("niloofar@gmail.com");
  await expect(page.getByTestId("identity-email-google")).toHaveAttribute("data-feedback-private", "");
  await expect(page.getByTestId("unlink-apple")).toBeVisible();
  await page.getByRole("group", { name: "حساب‌های وصل" }).evaluate((element) => element.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(3000); // the toast goes
  await shot(page, "section-both");
  expect((await ask(page, "/v1/me/identities")).items.map((item: { provider: string }) => item.provider)).toEqual(["apple", "google"]);

  await page.getByTestId("unlink-google").click();
  const sheet = page.getByRole("dialog", { name: "گوگل از حسابت جدا بشه؟" });
  await expect(sheet).toBeVisible();
  await settled(page);
  await shot(page, "unlink-confirm");
  await sheet.getByRole("button", { name: "نه" }).click();
  await expect(sheet).toBeHidden();
  await expect(identity(page, "google")).toContainText("niloofar@gmail.com");
  await page.getByTestId("unlink-google").click();
  await sheet.getByRole("button", { name: "جدا کن" }).click();
  await expect(identity(page, "google")).toContainText("وصل نیست");
  await expect(page.getByTestId("unlink-apple")).toHaveCount(0);
  expect((await ask(page, "/v1/me/identities")).items.map((item: { provider: string }) => item.provider)).toEqual(["apple"]);
});

test("a failed Apple revoke keeps both and says to try again", async ({ page }) => {
  await settings(page, "both");
  await page.route("**/api/v1/me/identities/apple", (route) => route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "apple_revoke_failed" }) }));
  await page.getByTestId("unlink-apple").click();
  await page.getByRole("dialog").getByRole("button", { name: "جدا کن" }).click();
  await expect(page.getByTestId("link-error")).toHaveText("الان نشد، یه کم دیگه دوباره امتحان کن");
  await expect(identity(page, "apple")).toContainText("مخفی (اپل)");
  await expect(page.getByTestId("unlink-apple")).toBeVisible();
  await shot(page, "revoke-failed");
});

test("a sign-in that belongs to another account opens the sheet with its username, and links nothing", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beytLinkConflict", "1"));
  await settings(page, "apple");
  await link(page, { provider: "google" });
  const sheet = page.getByRole("dialog", { name: /مال حساب \u2066@sara\.ghazal\u2069 هست/ });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("گوگل");
  await settled(page);
  await shot(page, "conflict-sheet");
  await sheet.getByRole("button", { name: "باشه" }).click();
  await expect(sheet).toBeHidden();
  await expect(identity(page, "google")).toContainText("وصل نیست");
});

test("with no username from the server the sheet says only «another account»", async ({ page }) => {
  await settings(page, "apple");
  await page.route("**/auth/link", (route) => route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "identity_in_use", username: null }) }));
  await link(page, { provider: "google" });
  const sheet = page.getByRole("dialog", { name: "این ورود با گوگل مال یه حساب دیگه‌ست" });
  await expect(sheet).toBeVisible();
  await expect(sheet).not.toContainText("@");
  await settled(page);
  await shot(page, "conflict-sheet-no-username");
});

test("onboarding's username step names the other provider and links it to an account that exists: the session becomes that account's and onboarding ends", async ({ page }) => {
  await openOnboarding(page, "account");
  await expect(page.getByTestId("onboarding")).toHaveAttribute("data-step", "account");
  await signInAs(page, { id: newId(), username: null, provider: "google", providerName: "نیلوفر" });
  await expect(page.getByTestId("onboarding")).toHaveAttribute("data-step", "username");
  await expect(page.getByTestId("link-existing")).toContainText("قبلاً با اپل حساب ساختی؟");
  await page.getByTestId("link-existing").scrollIntoViewIfNeeded();
  await shot(page, "onboarding-line");
  const before = (await sessionCookies(page)).map((cookie) => cookie.value).join();
  await link(page, { provider: "apple", id: "linked-sara", username: "sara", displayName: "سارا" });
  await expect(page.getByTestId("onboarding")).toHaveCount(0); // no username step, no visibility step
  expect((await sessionCookies(page)).map((cookie) => cookie.value).join()).not.toBe(before);
  expect((await ask(page, "/v1/me/identities")).items.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => fetch("/auth/session").then((answer) => answer.json()))).toMatchObject({ signedIn: true, user: { id: "linked-sara", username: "sara" } });
});

test("onboarding's line links a sign-in with no account of its own: the step stays, with a line that it is linked", async ({ page }) => {
  await openOnboarding(page, "account");
  await expect(page.getByTestId("onboarding")).toHaveAttribute("data-step", "account");
  await signInAs(page, { id: newId(), username: null, provider: "apple" });
  await expect(page.getByTestId("link-existing")).toContainText("قبلاً با گوگل حساب ساختی؟");
  await link(page, { provider: "google" });
  await expect(page.getByTestId("link-existing-note")).toHaveText("وصل شد");
  await expect(page.getByTestId("onboarding")).toHaveAttribute("data-step", "username");
});

test("a long email and the 409 sheet fit the small phone", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beytLinkConflict", "1"));
  await settings(page, "both", { provider: "google", email: "a.very.long.address.for.the.test@a-workspace-domain.example.com" });
  await expect(page.getByTestId("identity-email-google")).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
  await link(page, { provider: "apple" });
  const sheet = page.getByRole("dialog", { name: /مال حساب \u2066@sara\.ghazal\u2069 هست/ });
  await expect(sheet).toBeVisible();
  await settled(page);
  const box = (await sheet.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(await noSidewaysScroll(page)).toBe(true);
});

test("after a switch the live socket is opened again for the new account, which then gets live events", async ({ page }) => {
  const live = await fakeLive(page);
  await openOnboarding(page, "account");
  await expect(page.getByTestId("onboarding")).toHaveAttribute("data-step", "account");
  await signInAs(page, { id: newId(), username: null, provider: "google" });
  await expect(page.getByTestId("onboarding")).toHaveAttribute("data-step", "username");
  await expect.poll(() => live.sockets()).toBe(1); // the empty account's socket
  await link(page, { provider: "apple", id: "linked-sara", username: "sara", displayName: "سارا" });
  await expect(page.getByTestId("onboarding")).toHaveCount(0);
  await expect.poll(() => live.sockets()).toBe(2); // opened again for the account it moved into
  await live.push({ type: "friend.accepted", from: { username: "paria", displayName: "پریا", avatar: null } });
  await expect(toasts(page)).toContainText("پریا درخواستت رو قبول کرد");
});
