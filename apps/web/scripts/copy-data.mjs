// Copies the bundled poetry data (the .json files tools/ganjoor/build.py writes into the iOS app) into data/ (not committed),
// our poet introductions (tools/ganjoor/intros.json), and the three fonts the share cards are drawn with (assets/fonts) into data/fonts. The server reads them while it runs; the browser never gets them.
// Usage (from apps/web): node scripts/copy-data.mjs [target folder]
import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const source = new URL("../../ios/Yebeyt/Resources/Data/", import.meta.url);
const fonts = new URL("../../../assets/fonts/", import.meta.url);
const intros = new URL("../../../tools/ganjoor/intros.json", import.meta.url);
const cardFonts = ["Lalezar-Regular.ttf", "Parastoo-Bold.ttf", "Vazirmatn.ttf"];
const target = resolve(process.argv[2] ?? "data");
const files = readdirSync(source).filter((name) => name.endsWith(".json"));

rmSync(target, { recursive: true, force: true });
mkdirSync(resolve(target, "fonts"), { recursive: true });
for (const name of files) copyFileSync(new URL(name, source), resolve(target, name));
copyFileSync(intros, resolve(target, "intros.json"));
for (const name of cardFonts) copyFileSync(new URL(name, fonts), resolve(target, "fonts", name));
console.log(`copied ${files.length} data files and ${cardFonts.length} fonts to ${target}`);
