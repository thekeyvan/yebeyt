import { persianNumber } from "../persian";

/** «غزل شمارهٔ ۳» → «غزل ۳» (mirrors `shortTitle` of apps/webapp/lib/reader/text.ts). */
export const shortTitle = (title: string): string => title.replaceAll("شمارهٔ ", "");

/** Whitespace collapsed, doubled ZWNJ made one, a space before a kasra taken out (as the design boards clean the text). */
export const cleanText = (text: string): string => text.replace(/‌{2,}/g, "‌").replace(/\s+/g, " ").replace(/\u200c /g, " ").replace(/ \u200c/g, " ").replace(/ ِ/g, "ِ").trim();

/** The text without vowel marks (U+064B to U+065F, U+0670), for titles and descriptions. */
export const stripMarks = (text: string): string => cleanText(text.replace(/[ً-ٰٟ]/g, ""));

/** The longest start of `text` of at most `max` characters that ends at a word boundary; "" when even the first word is too long. */
export function cutWords(text: string, max: number): string {
  if (max < 1) return "";
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  return space > 0 ? cut.slice(0, space).replace(/[\s،؛:,.-]+$/, "") : "";
}

/** The rhythm without the parenthesis: «مفاعیلن مفاعیلن (هزج مثمن سالم)» → «مفاعیلن مفاعیلن». */
export const plainRhythm = (rhythm: string): string => rhythm.replace(/\s*\(.*$/, "").trim();

/** «۴۹۵ غزل». */
export const countOf = (count: number, unit: string): string => `${persianNumber(count)} ${unit}`;
