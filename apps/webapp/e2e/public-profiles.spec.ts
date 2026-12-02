import { expect, test } from "@playwright/test";
import { newId, openAccountApp, signInAs } from "./account";
import { expectRightToLeftAndFits, openSignedIn } from "./friends";
import { kept, sessionUser } from "./me";
import { openAtVisibilityStep, privacyNow, watchRequests } from "./public-profiles";

const step = (page: import("@playwright/test").Page) => page.getByTestId("onboarding");

test.describe("the page choice in onboarding", () => {
  test("«عمومی» is chosen and marked «پیشنهاد ما», the bar has four steps and there is no «رد شو»", async ({ page }) => {
    await openAtVisibilityStep(page);
    await expectRightToLeftAndFits(page);
    await expect(step(page)).toContainText("کی صفحه‌ت رو ببینه؟");
    await expect(step(page).getByRole("img", { name: "مرحله‌ی ۴ از ۴، صفحه‌ت" })).toBeVisible();
    await expect(page.getByTestId("onb-skip")).toHaveCount(0);
    await expect(page.getByTestId("onb-visibility-public")).toBeChecked();
    await expect(page.getByTestId("onb-visibility-public")).toContainText("پیشنهاد ما");
    await expect(page.getByTestId("onb-visibility-private")).not.toBeChecked();
    await expect(page.getByTestId("onb-visibility-private")).not.toContainText("پیشنهاد ما");
    await expect(step(page)).toContainText("پیام و بازی همچنان فقط با دوستات");
  });

  test("«خصوصی» then «بعدی» makes the page private and leaves every audience as it was", async ({ page }) => {
    await openAtVisibilityStep(page, { username: "niloofar", visibility: "public" });
    const visibility = watchRequests(page, "PUT", "/api/v1/me/visibility");
    const privacy = watchRequests(page, "PUT", "/api/v1/me/privacy");
    await page.getByTestId("onb-visibility-private").click();
    await expect(page.getByTestId("onb-visibility-private")).toBeChecked();
    await page.getByTestId("onb-next").click();
    await expect(step(page)).toHaveAttribute("data-step", "friends");
    expect(visibility).toEqual([{ visibility: "private" }]);
    expect(privacy).toEqual([]); // no patch for a private choice
    expect((await sessionUser(page))!.visibility).toBe("private");
    expect(await privacyNow(page)).toMatchObject({ reactionsAudience: "friends", dailyAudience: "friends", keptAudience: "friends" });
  });

  test("«عمومی» then «بعدی» sends the page and one patch for likes and daily results, and the privacy screen then says «همه» on those rows and «دوستام» on the divan", async ({ page }) => {
    await openAtVisibilityStep(page);
    const visibility = watchRequests(page, "PUT", "/api/v1/me/visibility");
    const privacy = watchRequests(page, "PUT", "/api/v1/me/privacy");
    await page.getByTestId("onb-next").click();
    await expect(step(page)).toHaveAttribute("data-step", "friends");
    expect(visibility).toEqual([{ visibility: "public" }]);
    await expect.poll(() => privacy).toEqual([{ reactionsAudience: "everyone", dailyAudience: "everyone" }]);
    expect((await sessionUser(page))!.visibility).toBe("public");
    await page.getByTestId("onb-home").click();
    await page.evaluate(() => sessionStorage.removeItem("beytOnboarding"));
    await page.goto("/me/privacy");
    await expect(page.getByTestId("privacy-reactions").getByRole("radio", { name: "همه" })).toBeChecked();
    await expect(page.getByTestId("privacy-daily").getByRole("radio", { name: "همه" })).toBeChecked();
    await expect(page.getByTestId("privacy-kept").getByRole("radio", { name: "دوستام" })).toBeChecked();
    await expect(page.getByTestId("privacy-page").getByRole("radio", { name: "عمومی" })).toBeChecked();
  });

  test("a choice made here means the one-time card never shows on the من tab", async ({ page }) => {
    await openAtVisibilityStep(page);
    await page.getByTestId("onb-visibility-private").click();
    await page.getByTestId("onb-next").click();
    await page.getByTestId("onb-home").click();
    await page.evaluate(() => sessionStorage.removeItem("beytOnboarding"));
    await page.goto("/me");
    await expect(page.getByTestId("profile-username")).toBeVisible();
    await expect(page.getByTestId("visibility-card")).toHaveCount(0);
  });

  test("the taste picked before the account goes up after the sign-in", async ({ page }) => {
    await openAccountApp(page, "/me");
    await page.evaluate(() => {
      localStorage.setItem("taste.poets", JSON.stringify(["saadi", "hafez"]));
      localStorage.setItem("taste.moods", JSON.stringify(["love"]));
    });
    await page.reload();
    const taste = watchRequests(page, "PUT", "/api/v1/me/taste");
    await expect(page.getByTestId("guest-profile")).toBeVisible();
    await signInAs(page, { id: newId(), username: "niloofar" });
    await expect.poll(() => taste).toEqual([{ poets: ["hafez", "saadi"], moods: ["love"] }]);
  });

  test("nothing goes up when the browser has no taste", async ({ page }) => {
    await openAccountApp(page, "/me");
    const taste = watchRequests(page, "PUT", "/api/v1/me/taste");
    await expect(page.getByTestId("guest-profile")).toBeVisible();
    await signInAs(page, { id: newId(), username: "niloofar" });
    await expect(page.getByTestId("profile-username")).toBeVisible();
    expect(taste).toEqual([]);
  });
});

test.describe("a public person's page", () => {
  test("the card, «دنبال کن» and «دوستی بخواه», and the tabs پسندیده‌ها · معماها · نشان‌ها; no counts of followers anywhere", async ({ page }) => {
    await openSignedIn(page, "/u/negar");
    await expectRightToLeftAndFits(page);
    await expect(page.getByTestId("person-name")).toHaveText("نگار");
    await expect(page.getByTestId("person-friends")).toHaveText("۱۲ دوست");
    await expect(page.getByTestId("person-league")).toHaveText("لیگ غزل‌باز");
    await expect(page.getByTestId("person-poets")).toHaveText("حافظ"); // from what she liked
    await expect(page.getByTestId("person-private-chip")).toHaveCount(0);
    await expect(page.getByTestId("person-follow")).toHaveText("دنبال کن");
    await expect(page.getByTestId("person-send")).toHaveText("دوستی بخواه");
    await expect(page.getByTestId("person-send")).toHaveClass(/bg-lapis/); // the main one
    await expect(page.getByTestId("person-follow")).not.toHaveClass(/bg-lapis/);
    await expect(page.getByTestId("person-lock")).toHaveCount(0);

    // The likes and reposts, newest first, with what she did and when; a couplet opens the reader.
    const items = page.getByTestId("activity-reactions").getByTestId("activity-item");
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText("پسندید · دیروز");
    await expect(items.nth(1)).toContainText("بازنشر کرد · ۳ روز پیش");
    await expect(items.first().getByTestId("activity-couplet")).toBeVisible();
    await page.getByRole("radio", { name: "معماها" }).click();
    const days = page.getByTestId("activity-daily").getByTestId("activity-item");
    await expect(days).toHaveCount(2);
    await expect(days.first()).toContainText("معمای امروز رو با ۲ فرصت حل کرد");
    await expect(days.nth(1)).toContainText("معمای دیروز رو با ۱ فرصت حل کرد");
    await page.getByRole("radio", { name: "نشان‌ها" }).click();
    await expect(page.getByTestId("person-badges").getByTestId("badge-streak7")).toContainText("۷ روز");
    await expect(page.getByTestId("badge-firstMosh")).toHaveCount(0);

    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/دنبال‌کننده|فالوور|دنبال‌شونده/);
  });

  test("«دنبال کن» shows at once, «دنبالش می‌کنی» takes it back, and the friend button is its own", async ({ page }) => {
    await openSignedIn(page, "/u/negar");
    const follows = watchRequests(page, "POST", "/api/v1/follows/negar");
    const unfollows: unknown[] = [];
    page.on("request", (request) => request.method() === "DELETE" && request.url().endsWith("/api/v1/follows/negar") && unfollows.push(null));
    await page.getByTestId("person-follow").click();
    await expect(page.getByTestId("person-follow")).toHaveText("دنبالش می‌کنی");
    await expect(page.getByTestId("person-follow")).toHaveClass(/bg-white/); // the quiet one now
    expect(follows).toHaveLength(1);
    await page.reload();
    await expect(page.getByTestId("person-follow")).toHaveText("دنبالش می‌کنی"); // kept by the server
    await page.getByTestId("person-follow").click();
    await expect(page.getByTestId("person-follow")).toHaveText("دنبال کن");
    await expect.poll(() => unfollows).toHaveLength(1);
    // The request is another thing: the follow button stays (a request does not follow).
    await page.getByTestId("person-send").click();
    await expect(page.getByTestId("person-cancel")).toHaveText("درخواست فرستادی");
    await expect(page.getByTestId("person-follow")).toBeVisible();
  });

  test("a friend has the chip «دوستین» and no follow button; the tabs are there", async ({ page }) => {
    await openSignedIn(page, "/u/sara.ghazal");
    await expect(page.getByTestId("person-friend-chip")).toHaveText("دوستین");
    await expect(page.getByTestId("person-follow")).toHaveCount(0);
    await expect(page.getByTestId("person-message")).toBeVisible();
    await expect(page.getByRole("radio", { name: "پسندیده‌ها" })).toBeChecked();
    await page.getByRole("radio", { name: "نشان‌ها" }).click();
    await expect(page.getByTestId("badge-streak7")).toBeVisible();
  });

  test("a guest has no page to read and «دوستی بخواه» asks for an account", async ({ page }) => {
    await openAccountApp(page, "/u/negar");
    await expect(page.getByTestId("person-send")).toHaveText("دوستی بخواه");
    await expect(page.getByTestId("person-follow")).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "معماها" })).toHaveCount(0);
  });
});

test.describe("a private person's page", () => {
  test("only the lock card, «صفحه‌ی خصوصی» and «دوستی بخواه»: no follow, no tabs, no friend count", async ({ page }) => {
    await openSignedIn(page, "/u/pedram");
    await expectRightToLeftAndFits(page);
    await expect(page.getByTestId("person-name")).toHaveText("پدرام");
    await expect(page.getByTestId("person-private-chip")).toHaveText("صفحه‌ی خصوصی");
    await expect(page.getByTestId("person-friends")).toHaveCount(0);
    await expect(page.getByTestId("person-league")).toHaveCount(0);
    await expect(page.getByTestId("person-follow")).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "پسندیده‌ها" })).toHaveCount(0);
    await expect(page.getByTestId("person-lock").getByRole("heading", { name: "این صفحه خصوصیه" })).toBeVisible();
    await expect(page.getByTestId("person-lock")).toContainText("پدرام صفحه‌ش رو فقط به دوستاش نشون می‌ده.");
    await page.getByTestId("person-send").click();
    await expect(page.getByTestId("person-cancel")).toHaveText("درخواست فرستادی");
    await expect(page.getByTestId("person-lock")).toBeVisible(); // asked, not yet a friend
  });

  test("the menu keeps report and block", async ({ page }) => {
    await openSignedIn(page, "/u/pedram");
    await page.getByTestId("person-menu").click();
    await expect(page.getByTestId("report-item")).toBeVisible();
    await expect(page.getByTestId("block-item")).toBeVisible();
    await expect(page.getByTestId("unfriend-item")).toHaveCount(0);
  });

  test("the server refuses a follow of it (409 private) and what it shows (403 private)", async ({ page }) => {
    await openSignedIn(page, "/me/licenses");
    const answers = await page.evaluate(async () => {
      const follow = await fetch("/api/v1/follows/pedram", { method: "POST" });
      const activity = await fetch("/api/v1/users/pedram/activity?kind=daily");
      return [follow.status, await follow.json(), activity.status, await activity.json()];
    });
    expect(answers).toEqual([409, { error: "private" }, 403, { error: "private" }]);
  });
});

test.describe("حریم خصوصی", () => {
  test("«صفحه‌ی من» on top, then the three rows, the email switch and the existing ones; the visibility switch leaves the rows alone", async ({ page }) => {
    await openSignedIn(page, "/me/privacy");
    await expectRightToLeftAndFits(page);
    const card = page.getByTestId("privacy-page");
    await expect(card).toContainText("صفحه‌ی من");
    await expect(card.getByRole("radio", { name: "عمومی" })).toBeChecked();
    await expect(page.getByTestId("privacy-visibility-note")).toContainText("کسی که خصوصی بشی و دنبالت می‌کرد ولی دوستت نیست، دیگه نمی‌بینه");
    for (const row of ["reactions", "daily", "kept"]) {
      const options = page.getByTestId(`privacy-${row}`).getByRole("radio");
      await expect(options).toHaveText(["همه", "دوستام", "فقط خودم"]);
      await expect(page.getByTestId(`privacy-${row}`).getByRole("radio", { name: "دوستام" })).toBeChecked(); // everything shows to friends until chosen
    }
    await expect(page.getByTestId("privacy-reactions")).toContainText("بیت‌هایی که پسندیدم و بازنشر کردم");
    await expect(page.getByTestId("privacy-daily")).toContainText("معمای امروزم");
    await expect(page.getByTestId("privacy-kept")).toContainText("دیوانم");
    await expect(page.getByTestId("privacy-email")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("privacy-online")).toBeVisible();

    const visibility = watchRequests(page, "PUT", "/api/v1/me/visibility");
    const privacy = watchRequests(page, "PUT", "/api/v1/me/privacy");
    await card.getByRole("radio", { name: "خصوصی" }).click();
    await expect(card.getByRole("radio", { name: "خصوصی" })).toBeChecked();
    expect(visibility).toEqual([{ visibility: "private" }]);
    expect((await sessionUser(page))!.visibility).toBe("private");
    expect(privacy).toEqual([]);
    await expect(page.getByTestId("privacy-reactions").getByRole("radio", { name: "دوستام" })).toBeChecked();
  });

  test("a row is sent alone as one of the new fields, never an older one; the email switch is a field too", async ({ page }) => {
    await openSignedIn(page, "/me/privacy");
    const puts = watchRequests(page, "PUT", "/api/v1/me/privacy");
    await page.getByTestId("privacy-reactions").getByRole("radio", { name: "همه" }).click();
    await expect.poll(() => puts.at(-1)).toEqual({ reactionsAudience: "everyone" });
    await page.getByTestId("privacy-daily").getByRole("radio", { name: "فقط خودم" }).click();
    await expect.poll(() => puts.at(-1)).toEqual({ dailyAudience: "me" });
    await page.getByTestId("privacy-email").click();
    await expect.poll(() => puts.at(-1)).toEqual({ findableByEmail: false });
    expect(JSON.stringify(puts)).not.toMatch(/Visibility/);
    await page.reload();
    await expect(page.getByTestId("privacy-reactions").getByRole("radio", { name: "همه" })).toBeChecked();
    await expect(page.getByTestId("privacy-daily").getByRole("radio", { name: "فقط خودم" })).toBeChecked();
    await expect(page.getByTestId("privacy-email")).toHaveAttribute("aria-checked", "false");
    expect(await privacyNow(page)).toMatchObject({ reactionsAudience: "everyone", dailyAudience: "me", findableByEmail: false, keptAudience: "friends", keptVisibility: "friends" });
  });

  test("a change saved by the earlier version under the older names goes up under the new ones", async ({ page }) => {
    await openAccountApp(page, "/me");
    await page.evaluate(() => localStorage.setItem("me.privacy.unsent", JSON.stringify({ keptVisibility: "me", showOnline: false })));
    await page.goto("/me");
    await expect(page.getByTestId("guest-profile")).toBeVisible();
    const puts = watchRequests(page, "PUT", "/api/v1/me/privacy");
    await signInAs(page, { id: newId(), username: "niloofar" });
    await page.goto("/me/privacy");
    await expect.poll(() => puts).toEqual([{ keptAudience: "me", reactionsAudience: "me", showOnline: false }]);
    await expect.poll(() => kept(page, "me.privacy.unsent")).toBe("{}");
  });

  test("a guest has no «صفحه‌ی من» card, and the rows work on this device", async ({ page }) => {
    await openAccountApp(page, "/me/privacy");
    await expect(page.getByTestId("privacy-page")).toHaveCount(0);
    await page.getByTestId("privacy-kept").getByRole("radio", { name: "همه" }).click();
    await expect(page.getByTestId("privacy-kept").getByRole("radio", { name: "همه" })).toBeChecked();
    await page.goto("/me/divan");
    await expect(page.getByTestId("divan-visibility")).toHaveText("همه");
  });
});

test.describe("the one-time card on the من tab", () => {
  test("shows once for a private account that was never asked: «ببین» opens حریم خصوصی and it does not come back", async ({ page }) => {
    await openSignedIn(page, "/me", { visibility: "private" });
    const card = page.getByTestId("visibility-card");
    await expect(card).toContainText("صفحه‌ت می‌تونه عمومی باشه");
    await expect(card).toContainText("الان فقط دوستات صفحه‌ت رو می‌بینن");
    await card.getByTestId("visibility-card-open").click();
    await expect(page).toHaveURL(/\/me\/privacy$/);
    await expect(page.getByTestId("privacy-page").getByRole("radio", { name: "خصوصی" })).toBeChecked();
    await page.goto("/me");
    await expect(page.getByTestId("profile-username")).toBeVisible();
    await expect(page.getByTestId("visibility-card")).toHaveCount(0);
  });

  test("«بعداً» closes it for good, for this account only", async ({ page }) => {
    const id = newId();
    await openSignedIn(page, "/me", { id, visibility: "private" });
    await page.getByTestId("visibility-card-close").click();
    await expect(page.getByTestId("visibility-card")).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("profile-username")).toBeVisible();
    await expect(page.getByTestId("visibility-card")).toHaveCount(0);
    expect(JSON.parse((await kept(page, "me.visibilityCard.seen"))!)).toEqual([id]);
    await openSignedIn(page, "/me", { id: newId(), visibility: "private" }); // another account is asked on its own
    await expect(page.getByTestId("visibility-card")).toBeVisible();
  });

  test("never shows for a public page, nor to a guest", async ({ page }) => {
    await openSignedIn(page, "/me", { visibility: "public" });
    await expect(page.getByTestId("profile-username")).toBeVisible();
    await expect(page.getByTestId("visibility-card")).toHaveCount(0);
    await page.evaluate(() => fetch("/auth/logout", { method: "POST" }));
    await page.goto("/me");
    await expect(page.getByTestId("guest-profile")).toBeVisible();
    await expect(page.getByTestId("visibility-card")).toHaveCount(0);
  });
});

test.describe("«پیدا کردن دوست» (PeopleStart)", () => {
  test("shows the people to follow with why, and the invite link row, while the field is empty; no contacts card", async ({ page }) => {
    await openSignedIn(page, "/people");
    await expectRightToLeftAndFits(page);
    const start = page.getByTestId("people-start");
    await expect(start.getByRole("heading", { name: "شاید بخوای دنبالشون کنی" })).toBeVisible();
    await expect(start.getByTestId("suggestion-negar")).toContainText("شاعرهای محبوبتون یکیه");
    await expect(start.getByTestId("suggestion-raha")).toContainText("توی لیگ تو هست");
    await expect(start.getByTestId("suggestion-arman")).toContainText("دوست دوستاته");
    await expect(start.getByTestId("people-start-invite")).toHaveAttribute("href", "/me/invite");
    await expect(page.getByText("مخاطب")).toHaveCount(0);

    await page.getByTestId("suggestion-follow-negar").click();
    await expect(page.getByTestId("suggestion-follow-negar")).toHaveText("دنبالش می‌کنی");
    await page.getByTestId("suggestion-follow-negar").click();
    await expect(page.getByTestId("suggestion-follow-negar")).toHaveText("دنبال کن");

    // Typing hides it; clearing brings it back.
    const field = page.getByRole("searchbox", { name: "نام کاربری…" });
    await field.fill("sa");
    await expect(page.getByTestId("people-start")).toHaveCount(0);
    await expect(page.getByTestId("person-sara.ghazal")).toBeVisible();
    await field.fill("");
    await expect(page.getByTestId("people-start")).toBeVisible();
  });

  test("a face opens the person's page; a followed person is there when the page is read again", async ({ page }) => {
    await openSignedIn(page, "/people");
    await page.getByTestId("suggestion-follow-arman").click();
    await expect(page.getByTestId("suggestion-follow-arman")).toHaveText("دنبالش می‌کنی");
    await page.getByTestId("suggestion-arman").click();
    await expect(page).toHaveURL(/\/u\/arman$/);
    await expect(page.getByTestId("person-follow")).toHaveText("دنبالش می‌کنی");
    await page.getByRole("button", { name: "برگشت" }).click();
    await expect(page.getByTestId("suggestion-negar")).toBeVisible();
    await expect(page.getByTestId("suggestion-arman")).toHaveCount(0); // followed: no longer suggested
  });

  test("every «پیدا کردن دوست» lands on it, and a guest has only the invite row", async ({ page }) => {
    await openSignedIn(page, "/");
    await page.getByTestId("find-people").click();
    await expect(page.getByTestId("people-start").getByTestId("suggestion-negar")).toBeVisible();

    const guest = await page.context().newPage();
    await guest.context().clearCookies();
    await openAccountApp(guest, "/people");
    await expect(guest.getByTestId("people-start-invite")).toBeVisible();
    await expect(guest.getByTestId("suggestion-negar")).toHaveCount(0);
  });
});

test.describe("«تازه‌ها» with suggestions", () => {
  test("with nothing from friends or follows: the line, the carousel with «دنبال کن», and the suggested item tagged «پیشنهاد»", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("beytEmpty", "EmptyHomeFriends"));
    await openSignedIn(page, "/");
    const feed = page.getByTestId("friends-feed");
    await expect(feed.getByRole("heading", { name: "تازه‌ها" })).toBeVisible();
    await expect(feed.getByTestId("feed-follows-nobody")).toContainText("هنوز کسی رو دنبال نمی‌کنی؛ اینا رو بقیه گذاشتن");
    const carousel = feed.getByTestId("feed-suggestions");
    await expect(carousel.getByTestId("suggestion-negar")).toContainText("نگار");
    await expect(carousel.getByTestId("suggestion-follow-negar")).toHaveText("دنبال کن");
    await expect(feed.getByTestId("feed-item")).toHaveCount(1);
    await expect(feed.getByTestId("feed-suggested-tag")).toHaveText("پیشنهاد");
    await carousel.getByTestId("suggestion-follow-negar").click();
    await expect(carousel.getByTestId("suggestion-follow-negar")).toHaveText("دنبالش می‌کنی");
  });

  test("a followed person's items come in as theirs, without the tag", async ({ page }) => {
    await openSignedIn(page, "/u/negar");
    await page.getByTestId("person-follow").click();
    await expect(page.getByTestId("person-follow")).toHaveText("دنبالش می‌کنی");
    await page.goto("/");
    const feed = page.getByTestId("friends-feed");
    await expect(feed.getByTestId("feed-item")).toHaveCount(5);
    await expect(feed.getByTestId("feed-item").filter({ hasText: "نگار" })).toContainText("نگار یه بیت به اشتراک گذاشت");
    await expect(feed.getByTestId("feed-item").filter({ hasText: "نگار" }).getByTestId("feed-suggested-tag")).toHaveCount(0);
    await expect(feed.getByTestId("feed-suggested-tag")).toHaveCount(1); // only آرمان is still a suggestion
  });

  test("a guest sees a sign-in card with no faces, and the gate comes up for «ورود یا ساخت حساب»", async ({ page }) => {
    await openAccountApp(page, "/");
    const card = page.getByTestId("feed-guest");
    await expect(card).toContainText("ببین بقیه چی می‌خونن");
    await expect(card.locator("svg[viewBox='0 0 300 300'], img")).toHaveCount(0);
    await card.getByRole("button", { name: "ورود یا ساخت حساب" }).click();
    await expect(page.getByRole("dialog", { name: /یه حساب لازمه/ })).toContainText("دنبال کردن آدم‌ها و دیدن تازه‌هاشون");
  });
});
