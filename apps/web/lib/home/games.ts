import { WEBAPP_URL } from "../config";

export type GameKey = "daily" | "jigsaw" | "poet" | "misra" | "book" | "match" | "listen" | "mosh" | "duel";

/** The nine games: the name and line of the board, and the web app page each opens. `friends` marks the two that need an account. */
export const GAMES: readonly { key: GameKey; name: string; line: string; path: string; friends?: true }[] = [
  { key: "daily", name: "معمای امروز", line: "هر روز یه کلمه‌ی گمشده", path: "/games/daily" },
  { key: "jigsaw", name: "جورچین بیت", line: "تیکه‌ها رو بچین", path: "/games/jigsaw" },
  { key: "poet", name: "حدس شاعر", line: "بیت مال کیه؟", path: "/games/poet" },
  { key: "misra", name: "مصراع دوم", line: "نیمه‌ی دوم رو پیدا کن", path: "/games/misra" },
  { key: "book", name: "از کدوم کتاب؟", line: "شاهنامه یا گلستان؟", path: "/games/book" },
  { key: "match", name: "معنی‌یاب", line: "بیت و معنیش", path: "/games/match" },
  { key: "listen", name: "گوش کن", line: "گوش کن و حدس بزن", path: "/games/listen" },
  { key: "mosh", name: "مشاعره", line: "با یه دوست، نوبتی", path: "/games/lobby?game=mosh", friends: true },
  { key: "duel", name: "بازی رودررو", line: "پنج دور، رودررو", path: "/games/lobby?game=duel", friends: true },
];

/** A page of the web app, as a full address. */
export const webApp = (path = ""): string => `${WEBAPP_URL}${path}`;
