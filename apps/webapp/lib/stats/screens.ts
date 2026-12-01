import { isPoetryPath } from "@yebeyt/stats";
import { screenAt, type ScreenName } from "../feedback/screens";

/**
 * The name each screen of the feedback log goes by in the usage stats: Latin, lower case and fixed, so a name is never typed text, a username or a code
 * (the person's page is «person», a chat «chat», a challenge «challenge»; the server accepts only names of this shape, see packages/stats).
 */
export const screenSlugs: Record<ScreenName, string> = {
  خونه: "home",
  کاوش: "explore",
  بازی: "games",
  "پیام‌ها": "messages",
  من: "me",
  کتابخونه: "library",
  کتاب: "book",
  "بخش کتاب": "section",
  "صفحه‌ی شاعر": "poet",
  "جست‌وجو": "search",
  موضوع: "mood",
  "همه‌ی شاعرها": "poets",
  "همه‌ی بازی‌ها": "games-catalog",
  دیوان: "divan",
  "حریم خصوصی": "privacy",
  چهره: "avatar",
  "دعوت دوستان": "invite",
  تنظیمات: "settings",
  "نشان‌ها": "badges",
  مجوزها: "licenses",
  گفتگو: "chat",
  "دیوان مشترک": "shared-divan",
  "پیدا کردن دوست": "people",
  "صفحه‌ی یه آدم": "person",
  "رده‌بندی": "leaderboard",
  دوستا: "friends",
  "درخواست‌های دوستی": "requests",
  "خوندن شعر": "reader",
  "معمای امروز": "daily",
  "جورچین بیت": "jigsaw",
  "حدس شاعر": "poet-game",
  "مصراع دوم": "misra",
  "از کدوم کتاب؟": "book-game",
  "معنی‌یاب": "match",
  "گوش کن": "listen",
  "بازی با دوست": "lobby",
  مشاعره: "mosh",
  "بازی رودررو": "duel",
  چالش: "challenge",
  "فال حافظ": "fal",
};

/** What to count for the page at `pathname`: the poem's own path in the reader when it is a plain Ganjoor path, else the screen's name. Never a query, a username or a code. */
export function viewAt(pathname: string): string {
  const poem = /^\/poem(\/.+?)\/?$/.exec(pathname)?.[1];
  if (poem && isPoetryPath(poem)) return poem;
  return screenSlugs[screenAt(pathname)];
}
