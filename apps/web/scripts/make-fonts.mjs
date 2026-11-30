// Makes the site's woff2 fonts: each font of tokens.json (assets/fonts) cut down to Persian and Arabic letters, the joiners and
// marks, Basic Latin and common punctuation, then written to public/fonts (not committed). The first load stays small.
// Usage (from apps/web): node scripts/make-fonts.mjs [target folder]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import subsetFont from "subset-font";

const root = new URL("../../../", import.meta.url);
const target = resolve(process.argv[2] ?? "public/fonts");
const tokens = JSON.parse(readFileSync(new URL("packages/tokens/tokens.json", root), "utf8"));

const ranges = [
  [0x20, 0x7e], // Basic Latin
  [0xa0, 0xbf], // « » and Latin punctuation
  [0x600, 0x6ff], // Arabic and Persian letters, marks, Persian digits
  [0x750, 0x77f],
  [0x200c, 0x200f], // ZWNJ, joiner, direction marks
  [0x2010, 0x2027], // dashes, quotes, ellipsis
  [0x2039, 0x203a],
  [0xfb50, 0xfdff],
  [0xfe70, 0xfeff],
];
const text = ranges.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i))).join("");

// The site draws Vazirmatn at weights 400 to 800 only; cutting the variable font's range there saves about a quarter of the file.
const weights = { "Vazirmatn.ttf": { wght: { min: 400, max: 800 } } };

mkdirSync(target, { recursive: true });
for (const { file } of Object.values(tokens.fonts)) {
  const source = readFileSync(new URL(`assets/fonts/${file}`, root));
  const woff2 = await subsetFont(source, text, { targetFormat: "woff2", ...(weights[file] ? { variationAxes: weights[file] } : {}) });
  const name = file.replace(/\.ttf$/, ".woff2");
  writeFileSync(resolve(target, name), woff2);
  console.log(`${name} ${(woff2.length / 1024).toFixed(0)} KB`);
}
