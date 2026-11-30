import { persianDigits } from "../persian";

/** The clock to the next puzzle: «۰۷:۱۲:۴۰», hours, minutes and seconds to Tehran midnight, in Persian digits (Games/DailyDoneView.swift `DailyCountdown`). */
export function countdownText(seconds: number): string {
  const left = Math.max(0, Math.ceil(seconds));
  return [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60].map((part) => persianDigits(part).padStart(2, persianDigits(0))).join(":");
}
