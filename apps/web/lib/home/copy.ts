import { persianNumber } from "../persian";

export const SEO_TITLE = "یه بیت · فال حافظ، شعر فارسی و بازی با شعر";
export const SEO_DESCRIPTION = "هر روز یه بیت تازه، فال حافظ، دیوان شاعرها با معنی و خوانش و نُه تا بازی با شعر. رایگانه و بدون ثبت‌نام، هم روی وب هم روی گوشی.";

/** The line under the buttons; the iPhone app is named only once it is on the store (a store id is set). */
export const soonLine = (storeId: string): string =>
  storeId ? "رایگان · بدون ثبت‌نام شروع کن · اندروید: به‌زودی" : "رایگان · بدون ثبت‌نام شروع کن · اپ آیفون و اندروید: به‌زودی";

export type Faq = { q: string; a: string };

/** Questions the home page and the games page share. */
export const FREE_FAQ: Faq = { q: "یه بیت رایگانه؟", a: "آره. خوندن، فال، بازی‌های تکی و مشاعره با دوستات رایگانه." };
export const ANDROID_FAQ: Faq = { q: "نسخه‌ی اندروید داره؟", a: "به‌زودی. تا اون موقع همه‌چیز روی وب هم هست، توی مرورگر گوشیت: app.yebeyt.com" };

/** The questions of the home page; the answers say only what is true today. */
export function faqItems(storeId: string, ghazals: number): Faq[] {
  return [
    FREE_FAQ,
    { q: "برای شروع حساب لازمه؟", a: "نه. بدون حساب می‌خونی، فال می‌گیری و بازی می‌کنی. فقط برای امتیاز، رده‌بندی و بازی با دوستات با اپل یا گوگل وارد می‌شی." },
    {
      q: "اپ آیفون داره؟",
      a: storeId ? "آره، از اپ‌استور نصبش کن. روی وب هم همه‌چیز هست." : "به‌زودی روی اپ‌استور میاد. تا اون موقع همه‌چیز روی وب هست، توی مرورگر گوشیت: app.yebeyt.com",
    },
    ANDROID_FAQ,
    { q: "شعرها از کجا میاد؟", a: "متن شعرها، معنی‌ها و خوانش‌ها از گنجور میاد، بزرگ‌ترین مجموعه‌ی آزاد شعر فارسی. بعضی معنی‌ها با کمک هوش مصنوعی نوشته شدن و کنارشون نوشته شده." },
    { q: "فال حافظ چطوری گرفته می‌شه؟", a: `نیت می‌کنی، دیوان رو نگه می‌داری و یکی از ${persianNumber(ghazals)} غزل حافظ برات باز می‌شه، با معنی ساده‌ی بیت اولش.` },
  ];
}

/** The four cards; the first says how big the library is. */
export const features = (poets: number, books: number) =>
  [
    { title: "بخون", line: `${persianNumber(poets)} شاعر، ${persianNumber(books)} کتاب. بیت به بیت با معنی، و خوانش گنجور.`, link: "کتابخونه رو ببین", href: "/poets", color: "lapis", shot: "Library" },
    { title: "بازی کن", line: "جورچین بیت، حدس شاعر، مصراع دوم و شش بازی دیگه.", link: "بازی‌ها", href: "/games", color: "fire", shot: "GamesE" },
    { title: "فال بگیر", line: "نیت کن، دیوان رو نگه دار، غزلت باز می‌شه.", link: "فال حافظ", href: "/fal", color: "amber", shot: "FalResult" },
    { title: "با دوستات", line: "مشاعره، چالش و دیوان مشترک. بیت بفرست، جواب بگیر.", link: "مشاعره", href: "/games#mosh", color: "magenta", shot: "PlayMosh" },
  ] as const;
