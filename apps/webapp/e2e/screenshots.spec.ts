import { expect, test, type Page } from "@playwright/test";
import { openApp } from "./browse";
import { openAccountApp } from "./account";
import { openSignedIn } from "./friends";
import { openAtVisibilityStep } from "./public-profiles";
import { answerCouplet, centreOf, coupletOnCard, daily, emptySlots, holdAndMove, openRound, tapKeys } from "./games";
import { openListen } from "./listen";
import { openGame, options } from "./quiz";
import { openPoem, stubNetwork } from "./reader";

// Screenshots of the screens that prove the shell (not committed: e2e/__screenshots__ is ignored).
const shot = (name: string) => ({ path: `e2e/__screenshots__/${name}.png` });

test("home and the sticker page", async ({ page }, info) => {
  const { width, height } = page.viewportSize()!;
  const size = `${width}x${height}`;
  test.skip(!info.project.name.startsWith("chromium") || width === 390, "one browser, the two sizes of the brief");
  await page.goto("/");
  await page.screenshot(shot(`home-${size}`));
  await page.goto("/dev/stickers");
  await page.screenshot(shot(`stickers-${size}`));
});

test("a sheet open on the phone", async ({ page }, info) => {
  test.skip(!info.project.name.startsWith("chromium") || page.viewportSize()!.width !== 375, "the phone size of the brief");
  await page.goto("/dev/stickers");
  await page.getByRole("button", { name: "باز کردن برگه" }).click();
  await page.getByRole("dialog").waitFor();
  await page.waitForTimeout(800);
  await page.screenshot(shot("sheet-375x667"));
});

test.describe("the reader", () => {
  test.beforeEach(async ({ page }, info) => {
    const { width } = page.viewportSize()!;
    test.skip(!info.project.name.startsWith("chromium") || width === 390, "one browser, the two sizes of the brief");
    await stubNetwork(page);
  });

  test("couplet mode", async ({ page }) => {
    const { width, height } = page.viewportSize()!;
    await openPoem(page, "?c=1");
    await page.waitForTimeout(500);
    await page.screenshot(shot(`reader-couplet-${width}x${height}`));
  });

  test("meaning, whole poem, hold menu, text sheet and player", async ({ page }) => {
    const { width, height } = page.viewportSize()!;
    test.skip(width > 375, "the boards are phone boards");
    const size = `${width}x${height}`;
    await openPoem(page, "?c=1");
    await page.getByRole("button", { name: "معنی این بیت" }).click();
    await page.waitForTimeout(1200);
    await page.screenshot(shot(`reader-meaning-${size}`));

    await openPoem(page, "?c=1&mode=scroll");
    await page.waitForTimeout(500);
    await page.screenshot(shot(`reader-whole-${size}`));
    await page.getByTestId("couplet-1").click({ button: "right" });
    await page.getByRole("dialog", { name: "کارهای این بیت" }).waitFor();
    await page.waitForTimeout(900);
    await page.screenshot(shot(`reader-hold-${size}`));
    await page.keyboard.press("Escape");

    await openPoem(page, "?c=1");
    await page.getByRole("button", { name: "اندازه‌ی حروف" }).click();
    await page.getByRole("dialog", { name: "متن" }).waitFor();
    await page.waitForTimeout(900);
    await page.screenshot(shot(`reader-text-${size}`));
    await page.getByRole("button", { name: "تمام" }).click();
    await page.getByRole("dialog", { name: "متن" }).waitFor({ state: "hidden" });

    await page.getByRole("button", { name: "پخش خوانش" }).first().click();
    await page.getByRole("region", { name: "خوانش" }).waitFor();
    await page.waitForTimeout(1500);
    await page.screenshot(shot(`reader-player-${size}`));
  });
});

// The screens of W2 (home, explore, the library and search), on the fixed day with nothing from the network.
test.describe("browsing", () => {
  const screens = [
    { name: "home", path: "/", also: true },
    { name: "explore", path: "/explore" },
    { name: "library", path: "/explore/library", also: true },
    { name: "book", path: "/explore/book/hafez" },
    { name: "section", path: "/explore/section/hafez/ghazal" },
    { name: "poet", path: "/explore/poet/hafez" },
    { name: "poet-saadi", path: "/explore/poet/saadi" },
    { name: "poets", path: "/explore/poets" },
    { name: "search", path: "/explore/search?q=ساقی" },
    { name: "mood", path: "/explore/mood/love" },
  ];

  for (const { name, path, also } of screens) {
    test(name, async ({ page }, info) => {
      const { width, height } = page.viewportSize()!;
      test.skip(!info.project.name.startsWith("chromium") || width === 390 || (width > 375 && !also), "one browser; the phone, and the wide screen for two");
      await openApp(page, path);
      await page.locator("main [aria-busy=true]").waitFor({ state: "detached" });
      await page.waitForTimeout(1200);
      await page.screenshot(shot(`web2-${name}-${width}x${height}`));
    });
  }
});

// The screens of W3a (the games), on the fixed day and the fixed جورچین round with nothing from the network.
test.describe("the games", () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(!info.project.name.startsWith("chromium") || page.viewportSize()!.width === 390, "one browser, the two sizes of the brief");
  });

  test("the tab, the catalog and the daily puzzle", async ({ page }) => {
    const { width, height } = page.viewportSize()!;
    const size = `${width}x${height}`;
    await openRound(page, "/games");
    await page.getByTestId("daily-card").waitFor();
    await page.waitForTimeout(800);
    if (width === 375) await page.screenshot(shot(`web3a-tab-${size}`));
    await page.getByTestId("all-games").click();
    await page.getByTestId("catalog-daily").waitFor();
    await page.waitForTimeout(800);
    await page.screenshot(shot(`web3a-catalog-${size}`));
    test.skip(width > 375, "the phone size of the brief");

    await page.goto("/games/daily");
    await page.getByTestId("daily-couplet").waitFor();
    await tapKeys(page, daily.misses[0]!);
    await page.getByTestId("submit").click();
    await tapKeys(page, daily.word.slice(0, 2));
    await page.waitForTimeout(900);
    await page.screenshot(shot(`web3a-daily-mid-${size}`));
    await tapKeys(page, daily.word.slice(2));
    await page.getByTestId("submit").click();
    await page.getByTestId("answer-sheet").waitFor();
    await page.waitForTimeout(1000);
    await page.screenshot(shot(`web3a-daily-solved-${size}`));
  });

  test("جورچین: mid-drag, wrong with the sheet, and the end of the round", async ({ page, browserName }) => {
    test.setTimeout(150_000);
    const { width, height } = page.viewportSize()!;
    const size = `${width}x${height}`;
    await openRound(page, "/games");
    await page.getByTestId("game-jigsaw").click();
    await page.getByTestId("jigsaw-card").waitFor();
    await page.waitForTimeout(900);
    const { words } = await coupletOnCard(page);
    const [first, second] = await emptySlots(page);
    const sticker = page.locator(`[data-testid^=sticker-][data-word="${words[first!]}"]`).first();
    await sticker.scrollIntoViewIfNeeded();
    const release = await holdAndMove(page, browserName, await centreOf(sticker), await centreOf(page.getByTestId(`slot-${second}`)));
    await page.screenshot(shot(`web3a-jigsaw-drag-${size}`));
    await release();
    await page.waitForTimeout(600);
    if (width > 375) await page.screenshot(shot(`web3a-jigsaw-${size}`));
    test.skip(width > 375, "the phone size of the brief");

    await page.reload();
    await page.getByTestId("jigsaw-card").waitFor();
    await answerCouplet(page, "wrong");
    await page.waitForTimeout(1000);
    await page.screenshot(shot(`web3a-jigsaw-wrong-${size}`));
    await page.getByTestId("next").click();
    for (let index = 1; index < 10; index++) {
      await answerCouplet(page, index < 7 ? "right" : "wrong");
      await page.getByTestId("next").click();
    }
    await page.getByTestId("round-end").waitFor();
    await page.waitForTimeout(1200);
    await page.screenshot(shot(`web3a-round-end-${size}`));
  });
});

// The screens of W3b (the quiz games, معنی‌یاب and گوش کن), on the fixed round with nothing from the network.
test.describe("the quiz games", () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(!info.project.name.startsWith("chromium") || page.viewportSize()!.width !== 375, "the phone size of the brief");
  });

  for (const kind of ["poet", "misra", "book"] as const) {
    test(`${kind} mid-question, and its sheet after a wrong answer`, async ({ page }) => {
      await openGame(page, `/games/${kind}`);
      await options(page).first().waitFor();
      await page.waitForTimeout(900);
      await options(page).nth(1).click();
      await page.screenshot(shot(`web3b-${kind}-375x667`));
      if (kind !== "poet") return;
      await page.getByTestId("confirm").click();
      await page.getByTestId("answer-sheet").waitFor();
      await page.waitForTimeout(1000);
      await page.screenshot(shot("web3b-answer-sheet-375x667"));
    });
  }

  test("معنی‌یاب with a pair made and a word in hand", async ({ page }) => {
    await openGame(page, "/games/match");
    await page.getByTestId("match-couplet").waitFor();
    await page.waitForTimeout(900);
    await page.getByTestId("word-0").click();
    await page.getByTestId("meaning-0").click();
    await page.getByTestId("word-1").click();
    await page.getByTestId("meaning-2").click();
    await page.waitForTimeout(900);
    await page.screenshot(shot("web3b-match-375x667"));
  });

  test("گوش کن while the clip plays", async ({ page }) => {
    await openListen(page, "measured");
    await page.getByRole("button", { name: "پخش" }).click();
    await expect(page.getByRole("button", { name: "مکث" })).toBeVisible();
    await page.waitForTimeout(1800);
    await page.screenshot(shot("web3b-listen-375x667"));
  });
});

// Slice «feat/empty-states», round A (home, explore, reading): each board on a phone (Chromium at 390×844), its title and its main button asserted and the screen kept.
// The boards are reached as the phone's `-beytEmpty <BoardName>` does: `sessionStorage.beytEmpty` (debug builds), or the screen's own address and a stubbed network.
test.describe("the empty states, round A", () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(!info.project.name.startsWith("chromium") || page.viewportSize()!.width !== 390, "one browser, the phone size");
    await stubNetwork(page, { api: true });
  });

  const board = (page: Page, name: string) => page.addInitScript((value) => sessionStorage.setItem("beytEmpty", value), name);
  const keep = async (page: Page, name: string) => {
    await page.waitForTimeout(600);
    await page.screenshot(shot(`empty-${name}`));
  };

  test("EmptyHomeFriends", async ({ page }) => {
    await board(page, "EmptyHomeFriends");
    await openSignedIn(page, "/");
    // With nothing from friends or follows the feed says so, offers the people to follow and shows one suggested item (the real board's answer).
    await expect(page.getByTestId("feed-follows-nobody")).toContainText("هنوز کسی رو دنبال نمی‌کنی");
    await expect(page.getByTestId("feed-suggestions").getByTestId("suggestion-follow-negar")).toHaveText("دنبال کن");
    await expect(page.getByTestId("feed-suggested-tag")).toHaveText("پیشنهاد");
    await keep(page, "EmptyHomeFriends");
  });

  test("EmptySearchStart", async ({ page }) => {
    await openApp(page, "/explore/search");
    await expect(page.getByRole("heading", { name: "دنبال چی می‌گردی؟" })).toBeVisible();
    await expect(page.getByTestId("search-example-مولانا")).toBeVisible();
    await keep(page, "EmptySearchStart");
    await page.getByTestId("search-trending-عشق").click();
    await expect(page.getByRole("searchbox")).toHaveValue("عشق");
    await expect(page.getByTestId("search-start")).toHaveCount(0);
  });

  test("EmptySearchNone", async ({ page }) => {
    await openApp(page, "/explore/search?q=سمرقندو بخارا");
    await expect(page.getByRole("heading", { name: "چیزی پیدا نکردیم" })).toBeVisible();
    await expect(page.getByTestId("empty-state")).toHaveAttribute("data-feedback-private", "");
    await keep(page, "EmptySearchNone");
    await page.getByRole("button", { name: "پاک کن و از اول" }).click();
    await expect(page.getByRole("heading", { name: "دنبال چی می‌گردی؟" })).toBeVisible();
  });

  test("EmptySearchNone with a suggestion", async ({ page }) => {
    await openApp(page, "/explore/search?q=حافض");
    await expect(page.getByTestId("search-suggestion")).toContainText("حافظ");
    await keep(page, "EmptySearchNone-suggestion");
    await page.getByTestId("search-suggestion").click();
    await expect(page.getByRole("heading", { level: 2, name: "شاعرها" })).toBeVisible();
  });

  test("EmptyLibraryNone", async ({ page }) => {
    await board(page, "EmptyLibraryNone");
    await openApp(page, "/explore/library");
    await expect(page.getByRole("heading", { name: "«شاملو» هنوز توی کتابخونه نیست" })).toBeVisible();
    await expect(page.getByRole("button", { name: "همه‌ی کتاب‌ها رو ببین" })).toBeVisible();
    await keep(page, "EmptyLibraryNone");
    await page.getByRole("button", { name: "بگو کدوم شاعر رو می‌خوای" }).click();
    const form = page.getByRole("dialog");
    await expect(form.getByRole("textbox")).toHaveValue("شاملو");
    await form.getByRole("button", { name: "بستن" }).click();
    await page.getByRole("dialog", { name: /ولش کنی/ }).getByRole("button", { name: "ول کن" }).click(); // the prefilled text is unsent work
    await expect(form).toHaveCount(0);
    await page.getByRole("button", { name: "همه‌ی کتاب‌ها رو ببین" }).click();
    await expect(page.getByTestId("empty-state")).toHaveCount(0);
  });

  test("EmptySectionNone", async ({ page }) => {
    await board(page, "EmptySectionNone");
    await openApp(page, "/explore/section/hafez/ghazal");
    await expect(page.getByRole("heading", { name: "توی غزلیات «کوسه» نیومده" })).toBeVisible();
    await expect(page.getByRole("link", { name: "توی همه‌ی شعرها بگرد" })).toBeVisible();
    await keep(page, "EmptySectionNone");
  });

  test("EmptyNotFound", async ({ page }) => {
    await openApp(page, "/explore/book/nope");
    await expect(page.getByRole("heading", { name: "این صفحه پیدا نشد" })).toBeVisible();
    await expect(page.getByRole("link", { name: "برو به خونه" })).toBeVisible();
    await keep(page, "EmptyNotFound");
  });

  test("EmptyPoemOffline", async ({ page }) => {
    await page.goto("/poem/saadi/divan/ghazal/sh12");
    await expect(page.getByRole("heading", { name: "این شعر هنوز اینجا نیست" })).toBeVisible();
    await expect(page.getByRole("button", { name: "دوباره" })).toBeVisible();
    for (const book of ["دیوان حافظ", "رباعیات خیام", "دوبیتی‌های باباطاهر"]) await expect(page.getByRole("link", { name: book })).toBeVisible();
    await keep(page, "EmptyPoemOffline");
    await page.getByRole("link", { name: "رباعیات خیام" }).click();
    await expect(page).toHaveURL(/\/explore\/book\/khayyam\/robaee/);
  });

  test("EmptyReaderLoading gives «دوباره» after ten seconds", async ({ page }) => {
    await page.route((url) => url.hostname === "raw.githubusercontent.com", () => {}); // never answers
    await page.goto("/poem/saadi/divan/ghazal/sh12");
    await expect(page.getByTestId("reader-loading")).toBeVisible();
    await expect(page.getByRole("button", { name: "دوباره" })).toHaveCount(0);
    await keep(page, "EmptyReaderLoading");
    await expect(page.getByRole("button", { name: "دوباره" })).toBeVisible({ timeout: 12_000 });
    await keep(page, "EmptyReaderLoading-slow");
  });

  test("EmptyOffline", async ({ page }) => {
    await board(page, "EmptyOffline");
    await openSignedIn(page, "/messages");
    await expect(page.getByRole("heading", { name: "اینترنت نیست" })).toBeVisible();
    await expect(page.getByRole("button", { name: "دوباره" })).toBeVisible();
    for (const chip of ["خوندن", "بازی‌های تکی", "دیوانت"]) await expect(page.getByRole("link", { name: chip })).toBeVisible();
    await keep(page, "EmptyOffline");
  });
});

// Slice «feat/empty-states», round B (games): each board on a phone (Chromium at 390×844), its title and its main button asserted and the screen kept.
test.describe("the empty states, round B", () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(!info.project.name.startsWith("chromium") || page.viewportSize()!.width !== 390, "one browser, the phone size");
  });

  const board = (page: Page, name: string) => page.addInitScript((value) => sessionStorage.setItem("beytEmpty", value), name);
  const keep = async (page: Page, name: string) => {
    await page.waitForTimeout(600);
    await page.screenshot(shot(`empty-${name}`));
  };

  test("EmptyDailyDone", async ({ page }) => {
    // Today's puzzle solved on the second try, and the seven days before it: an eight-day streak.
    await page.addInitScript((day) => {
      const record = { tries: ["نهاد", "نهاد"], hinted: [], outcome: "solved", points: 100 };
      localStorage.setItem("games.stats", JSON.stringify({ points: 800, solvedDays: Array.from({ length: 8 }, (_, back) => day - back), best: {}, daily: { [day]: record } }));
    }, daily.day);
    await openAccountApp(page, "/games/daily");
    await expect(page.getByRole("heading", { name: "امروز رو حل کردی!" })).toBeVisible();
    await expect(page.getByTestId("empty-state")).toContainText("با ۲ فرصت. رشته‌ات شد ۸ روز، فردا هم بیا که نشکنه.");
    await expect(page.getByTestId("daily-countdown")).toHaveText("۱۲:۰۰:۰۰"); // the debug day is fixed at noon in Tehran
    await expect(page.getByRole("link", { name: "کل بیت رو بخون" })).toBeVisible();
    await keep(page, "EmptyDailyDone");
    await page.getByRole("link", { name: "یه بازی دیگه" }).click();
    await expect(page).toHaveURL(/\/games\/catalog/);
  });

  test("EmptyDailyMissing", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("beytDailyMissing", "1"));
    await openAccountApp(page, "/games/daily");
    await expect(page.getByRole("heading", { name: "معمای امروز هنوز نرسیده" })).toBeVisible();
    await expect(page.getByRole("button", { name: "دوباره" })).toBeVisible();
    await expect(page.getByRole("link", { name: "تا اون موقع یه جورچین بزن" })).toBeVisible();
    await keep(page, "EmptyDailyMissing");
  });

  test("EmptyGameFailed", async ({ page }) => {
    await openListen(page, "none");
    await expect(page.getByRole("heading", { name: "گوش کن اینترنت می‌خواد" })).toBeVisible();
    await expect(page.getByRole("button", { name: "دوباره" })).toBeVisible();
    for (const game of ["جورچین بیت", "حدس شاعر", "مصراع دوم"]) await expect(page.getByTestId("empty-chips").getByRole("link", { name: game })).toBeVisible();
    await keep(page, "EmptyGameFailed");
  });

  test("EmptyBoardNoPoints", async ({ page }) => {
    await board(page, "EmptyBoardNoPoints");
    await openSignedIn(page, "/games/leaderboard?tab=league");
    await expect(page.getByRole("heading", { name: "هنوز توی لیگ نیستی" })).toBeVisible();
    await expect(page.getByRole("link", { name: "بزن بریم" })).toBeVisible();
    await keep(page, "EmptyBoardNoPoints");
  });

  test("EmptyBoardNoFriends", async ({ page }) => {
    await board(page, "EmptyBoardNoFriends");
    await openSignedIn(page, "/games/leaderboard?tab=friends");
    await expect(page.getByRole("heading", { name: "رده‌بندی دوستات خالیه" })).toBeVisible();
    await expect(page.getByRole("link", { name: "پیدا کردن دوست" })).toBeVisible();
    await expect(page.getByRole("link", { name: "دعوت با لینک" })).toBeVisible();
    await keep(page, "EmptyBoardNoFriends");
  });

  test("EmptyBoardNewWeek", async ({ page }) => {
    await board(page, "EmptyBoardNewWeek");
    // The new week's board shows only for someone who is on the global list (the privacy settings the browser keeps).
    await page.addInitScript(() => localStorage.setItem("me.privacy", JSON.stringify({ keptAudience: "friends", dailyAudience: "friends", reactionsAudience: "friends", findableByEmail: true, showOnline: true, inGlobalLeaderboard: true, messagesFrom: "friends", gameInvitesFrom: "all", allowReposts: true })));
    await openSignedIn(page, "/games/leaderboard?tab=global");
    await expect(page.getByRole("heading", { name: "هفته‌ی تازه شروع شد" })).toBeVisible();
    await expect(page.getByRole("link", { name: "بزن بریم" })).toBeVisible();
    await keep(page, "EmptyBoardNewWeek");
  });

  test("EmptyBadges", async ({ page }) => {
    await openAccountApp(page, "/me/badges");
    await expect(page.getByRole("heading", { name: "اولین نشانت یه بازی فاصله داره" })).toBeVisible();
    await expect(page.getByTestId("locked-badges").getByRole("listitem")).toHaveCount(4);
    await expect(page.getByRole("heading", { name: "نشان‌ها" }).locator("xpath=..")).toContainText("۰ از ۴");
    await expect(page.getByRole("link", { name: "اولین جورچین رو بزن" })).toBeVisible();
    await keep(page, "EmptyBadges");
  });

  test("EmptyLobbyNoFriends", async ({ page }) => {
    await board(page, "EmptyLobbyNoFriends");
    await openSignedIn(page, "/games/lobby");
    const card = page.getByTestId("empty-card");
    await expect(card.getByRole("heading", { name: "هنوز دوستی توی یه بیت نداری" })).toBeVisible();
    await expect(card.getByRole("button", { name: "لینک بازی رو بفرست" })).toBeVisible();
    await expect(card.getByRole("link", { name: "پیدا کردن دوست" })).toBeVisible();
    await keep(page, "EmptyLobbyNoFriends");
  });

  test("EmptyGamesFriends", async ({ page }) => {
    await board(page, "EmptyGamesFriends");
    await openSignedIn(page, "/games");
    const card = page.getByTestId("mosh-empty");
    await expect(card.getByRole("heading", { name: "نوبت هیچ‌کس نیست" })).toBeVisible();
    await keep(page, "EmptyGamesFriends");
    await card.getByRole("link", { name: "مشاعره با یه دوست" }).click();
    await expect(page).toHaveURL(/\/games\/lobby\?game=mosh/);
    await expect(page.getByTestId("lobby")).toBeVisible();
  });

  test("EmptyChallengeGone", async ({ page }) => {
    await board(page, "EmptyChallengeGone");
    await openSignedIn(page, "/c/7KQ2");
    await expect(page.getByRole("heading", { name: "این چالش تموم شده" })).toBeVisible();
    await expect(page.getByTestId("challenge-failed")).toContainText("7KQ2");
    await expect(page.getByRole("link", { name: "خودت یه چالش بساز" })).toBeVisible();
    await keep(page, "EmptyChallengeGone");
    await page.getByRole("link", { name: "برو به بازی‌ها" }).click();
    await expect(page).toHaveURL(/\/games$/);
  });
});

// Slice «feat/empty-states», round C (friends, messages, me): each board on a phone (Chromium at 390×844), its title and its main button asserted and the screen kept.
test.describe("the empty states, round C", () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(!info.project.name.startsWith("chromium") || page.viewportSize()!.width !== 390, "one browser, the phone size");
  });

  const board = (page: Page, name: string) => page.addInitScript((value) => sessionStorage.setItem("beytEmpty", value), name);
  const keep = async (page: Page, name: string) => {
    await page.waitForTimeout(600);
    await page.screenshot(shot(`empty-${name}`));
  };

  test("EmptyPeopleNone", async ({ page }) => {
    await board(page, "EmptyPeopleNone");
    await openSignedIn(page, "/people?q=nilou_r");
    await expect(page.getByRole("heading", { name: "کسی با @nilou_r نیست" })).toBeVisible();
    await expect(page.getByRole("link", { name: "لینک دعوت رو بفرست" })).toBeVisible();
    await keep(page, "EmptyPeopleNone");
    await page.getByRole("link", { name: "لینک دعوت رو بفرست" }).click();
    await expect(page).toHaveURL(/\/me\/invite/);
  });

  test("EmptyRequests", async ({ page }) => {
    await board(page, "EmptyRequests");
    await openSignedIn(page, "/messages/requests");
    await expect(page.getByRole("heading", { name: "درخواستی نداری" })).toBeVisible();
    await keep(page, "EmptyRequests");
    await page.getByRole("link", { name: "پیدا کردن دوست" }).click();
    await expect(page).toHaveURL(/\/people/);
  });

  test("EmptyFriends", async ({ page }) => {
    await board(page, "EmptyFriends");
    await openSignedIn(page, "/me/friends");
    await expect(page.getByRole("heading", { name: "هنوز دوستی نداری" })).toBeVisible();
    await expect(page.getByRole("link", { name: "پیدا کردن دوست" })).toBeVisible();
    await expect(page.getByRole("link", { name: "دعوت با لینک" })).toBeVisible();
    await keep(page, "EmptyFriends");
    await page.getByRole("link", { name: "دعوت با لینک" }).click();
    await expect(page).toHaveURL(/\/me\/invite/);
  });

  test("EmptyInbox", async ({ page }) => {
    await board(page, "EmptyInbox");
    await openSignedIn(page, "/messages");
    await expect(page.getByRole("heading", { name: "هنوز گفتگویی نداری" })).toBeVisible();
    await expect(page.getByRole("link", { name: "دوستاتو پیدا کن" })).toBeVisible();
    await expect(page.getByRole("link", { name: "دعوت با لینک" })).toBeVisible();
    await expect(page.getByText("نام کاربری دوستت رو پیدا کن")).toBeVisible();
    await expect(page.getByText("مخاطبات")).toHaveCount(0); // the web has no contacts
    await keep(page, "EmptyInbox");
    await page.getByRole("link", { name: "دوستاتو پیدا کن" }).click();
    await expect(page).toHaveURL(/\/people/);
  });

  test("EmptyInboxGuest shows the screen in the tab, not a gate", async ({ page }) => {
    await openAccountApp(page, "/messages");
    const card = page.getByTestId("guest-card");
    await expect(card.getByRole("heading", { name: "پیام‌ها مال دوستاست" })).toBeVisible();
    await expect(card.getByRole("button", { name: "ادامه با اپل" })).toBeVisible();
    await expect(card.getByRole("button", { name: "ادامه با گوگل" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await keep(page, "EmptyInboxGuest");
    await card.getByRole("link", { name: "فعلاً نه" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("EmptyChatNew", async ({ page }) => {
    await board(page, "EmptyChatNew");
    await openSignedIn(page, "/messages/sara.ghazal");
    await expect(page.getByRole("heading", { name: "اولین پیام رو تو بده" })).toBeVisible();
    await expect(page.getByTestId("start-couplet")).toBeVisible();
    await expect(page.getByTestId("start-mosh")).toBeVisible();
    await expect(page.getByText("فال دونفره بگیرید")).toHaveCount(0); // it comes with the fal
    await keep(page, "EmptyChatNew");
  });

  test("EmptyPickerSheet offers today's couplet when the divan is empty", async ({ page }) => {
    await board(page, "EmptyPickerSheet");
    await openSignedIn(page, "/messages/sara.ghazal");
    await page.getByTestId("start-couplet").click();
    const picker = page.getByRole("dialog", { name: "بیت بفرست" });
    await expect(picker.getByRole("heading", { name: "دیوانت هنوز خالیه" })).toBeVisible();
    await expect(picker.getByTestId("pick-today")).toBeVisible();
    await keep(page, "EmptyPickerSheet");
    await picker.getByTestId("pick-today").click();
    await expect(picker.getByTestId("picker-send")).toBeVisible();
  });

  test("EmptySharedDivan", async ({ page }) => {
    await board(page, "EmptySharedDivan");
    await openSignedIn(page, "/messages/sara.ghazal/divan");
    await expect(page.getByRole("heading", { name: "هنوز بیتی اینجا نیست" })).toBeVisible();
    await expect(page.getByRole("button", { name: "اولین بیت رو بذار" })).toBeVisible();
    await keep(page, "EmptySharedDivan");
    await page.getByRole("button", { name: "اولین بیت رو بذار" }).click();
    await expect(page.getByRole("dialog", { name: "یه بیت اضافه کن" })).toBeVisible();
  });

  test("EmptyDivan", async ({ page }) => {
    await openAccountApp(page, "/me/divan");
    await expect(page.getByRole("heading", { name: "دیوانت هنوز خالیه" })).toBeVisible();
    await expect(page.getByRole("link", { name: "بیت امروز رو ببین" })).toBeVisible();
    await expect(page.getByRole("link", { name: "برو کاوش" })).toBeVisible();
    await keep(page, "EmptyDivan");
    await page.getByRole("link", { name: "برو کاوش" }).click();
    await expect(page).toHaveURL(/\/explore/);
  });

  test("EmptyDivanNone", async ({ page }) => {
    await board(page, "EmptyDivanNone");
    await page.addInitScript(() => sessionStorage.setItem("beytSeedDivan", "1"));
    await openAccountApp(page, "/me/divan");
    await expect(page.getByRole("heading", { name: "توی دیوانت «ماه» نیست" })).toBeVisible();
    await expect(page.getByRole("link", { name: "توی همه‌ی شعرها بگرد" })).toBeVisible();
    await keep(page, "EmptyDivanNone");
    await page.getByRole("button", { name: "پاک کن" }).click();
    await expect(page.getByRole("heading", { name: "توی دیوانت «ماه» نیست" })).toHaveCount(0);
  });

  test("EmptyDivanOffline", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("beytSeedDivan", "1");
      // Three couplets of poems the browser does not have (their books are not bundled), on top of the sample ones: they cannot come without the network.
      const missing = ["/saadi/divan/ghazal/sh12#0", "/saadi/divan/ghazal/sh13#0", "/molana/masnavi/daftar1/sh1#0"];
      localStorage.setItem("reader.divan", JSON.stringify(missing.map((key, n) => ({ key, keptAt: new Date(Date.now() - (n + 1) * 3_600_000).toISOString() }))));
    });
    await openAccountApp(page, "/me/divan");
    await expect(page.getByTestId("divan-offline")).toContainText("اینترنت نیست");
    await expect(page.getByTestId("divan-offline")).toContainText("۳ تا از بیت‌هات");
    await keep(page, "EmptyDivanOffline");
  });

  test("EmptyProfileGuest", async ({ page }) => {
    await openAccountApp(page, "/me");
    await expect(page.getByTestId("profile-name")).toHaveText("مهمان");
    await expect(page.getByRole("button", { name: "ادامه با اپل" })).toBeVisible();
    await expect(page.getByRole("button", { name: "ادامه با گوگل" })).toBeVisible();
    await expect(page.getByTestId("empty-strip").getByRole("heading", { name: "دیوانت هنوز خالیه" })).toBeVisible();
    await expect(page.getByTestId("empty-strip").getByRole("link", { name: "برو کاوش" })).toBeVisible();
    await keep(page, "EmptyProfileGuest");
  });

  test("EmptyInviteNoName", async ({ page }) => {
    await openSignedIn(page, "/me/invite", { username: null });
    await expect(page.getByRole("heading", { name: "اول یه نام کاربری بساز" })).toBeVisible();
    await expect(page.getByTestId("invite-link")).toHaveCount(0);
    // The username step opens by itself over this screen; the screen is what is kept once it is put away, and its button brings the step back.
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await keep(page, "EmptyInviteNoName");
    await page.getByRole("button", { name: "نام کاربری بساز" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});

// Slice «feat/public-profiles», round C: the page choice, both person pages, the privacy screen, PeopleStart, the feed with suggestions and the one-time card, each on the
// phone (Chromium at 375 wide), kept as the boards' names.
test.describe("public profiles", () => {
  test.beforeEach(async ({}, info) => {
    test.skip(!info.project.name.startsWith("chromium") || info.project.use.viewport!.width !== 375, "one browser, the phone size");
  });

  const keep = async (page: Page, name: string) => {
    await page.waitForTimeout(700);
    await page.screenshot(shot(`slice5-${name}`));
  };

  test("OnbVisibility", async ({ page }) => {
    await openAtVisibilityStep(page);
    await expect(page.getByTestId("onb-visibility-public")).toBeChecked();
    await keep(page, "OnbVisibility");
  });

  test("PersonPublic and PersonPrivate", async ({ page }) => {
    await openSignedIn(page, "/u/negar");
    await expect(page.getByTestId("activity-reactions").getByTestId("activity-couplet").first()).toBeVisible();
    await keep(page, "PersonPublic");
    await page.goto("/u/pedram");
    await expect(page.getByTestId("person-lock")).toBeVisible();
    await keep(page, "PersonPrivate");
  });

  test("PrivacyVisibility", async ({ page }) => {
    await openSignedIn(page, "/me/privacy");
    await expect(page.getByTestId("privacy-page")).toBeVisible();
    await page.getByTestId("privacy-kept").getByRole("radio", { name: "فقط خودم" }).click();
    await page.getByTestId("privacy-reactions").getByRole("radio", { name: "همه" }).click();
    await page.getByTestId("privacy-daily").getByRole("radio", { name: "همه" }).click();
    await keep(page, "PrivacyVisibility");
  });

  test("PeopleStart", async ({ page }) => {
    await openSignedIn(page, "/people");
    await expect(page.getByTestId("suggestion-follow-arman")).toBeVisible();
    await page.getByTestId("suggestion-follow-arman").click();
    await expect(page.getByTestId("suggestion-follow-arman")).toHaveText("دنبالش می‌کنی");
    await keep(page, "PeopleStart");
  });

  test("FeedSuggestions", async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("beytEmpty", "EmptyHomeFriends"));
    await openSignedIn(page, "/");
    await expect(page.getByTestId("feed-suggestions").getByTestId("suggestion-negar")).toBeVisible();
    await page.getByTestId("friends-feed").evaluate((node) => node.scrollIntoView({ block: "start" }));
    await expect(page.getByTestId("feed-suggested-tag")).toBeVisible();
    await keep(page, "FeedSuggestions");
  });

  test("VisibilityCard", async ({ page }) => {
    await openSignedIn(page, "/me", { visibility: "private" });
    await expect(page.getByTestId("visibility-card")).toBeVisible();
    await keep(page, "VisibilityCard");
  });
});
