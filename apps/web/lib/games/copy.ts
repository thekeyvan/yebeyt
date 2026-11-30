import { faqItems, type Faq } from "../home/copy";

export const GAMES_TITLE = "بازی با شعر: جورچین بیت، مشاعره و حدس شاعر · یه بیت";
export const GAMES_DESCRIPTION = "نُه تا بازی با بیت‌های حافظ، سعدی و مولانا: معمای امروز، جورچین بیت، حدس شاعر و مشاعره با دوستات. رایگانه و روی وب هم بازی می‌شه.";
export const GAMES_LEAD = "نُه تا بازی با بیت‌های حافظ، سعدی، مولانا و بقیه. همه روی وب هم هست؛ برای امتیاز و رده‌بندی با اپل یا گوگل وارد شو.";

/** The friends' games need an account; the card says so. */
export const FRIEND_GAMES: readonly string[] = ["mosh", "duel"];

/** The three questions of the games page; the answers say only what is true today (the app is named only once it is on the store). */
export function gamesFaq(storeId: string, ghazals: number): Faq[] {
  const [free, , , android] = faqItems(storeId, ghazals) as [Faq, Faq, Faq, Faq];
  const points = storeId
    ? "وقتی با اپل یا گوگل وارد شی، امتیازت هم روی وب هم توی اپ یکیه و توی رده‌بندی هفتگی می‌ری."
    : "وقتی با اپل یا گوگل وارد شی، امتیازت روی حسابت می‌مونه و توی رده‌بندی هفتگی می‌ری. اپ که بیاد، همین حساب اونجا هم هست.";
  return [free, { q: "امتیازها کجا ثبت می‌شه؟", a: points }, android];
}
