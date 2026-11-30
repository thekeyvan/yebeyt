// Titles, descriptions and metadata of the poet, section and poem pages (the rules of the SiteSEO board).
import type { Metadata } from "next";
import { persianNumber } from "../persian";
import type { PoemView, PoetView, SectionView } from "./pages";
import { cutWords, shortTitle, stripMarks } from "./text";

/** A title is under 60 characters; a description is between the two others. */
export const TITLE_MAX = 59;
/** The title keeps this many words of the first hemistich, as the board does. */
const TITLE_WORDS = 4;
export const DESCRIPTION_MIN = 120;
export const DESCRIPTION_MAX = 155;

const BRAND = "یه بیت";

/** «غزل ۳ حافظ: اگر آن ترک شیرازی… با معنی»: the start of the first hemistich is cut at a word boundary to keep the title under 60 characters. */
export function poemTitle(short: string, poet: string, firstHemistich: string): string {
  const head = `${short} ${poet}`;
  const tail = "… با معنی";
  const words = stripMarks(firstHemistich).replace(/[،؛:؟!?«»]+/g, "").split(" ").slice(0, TITLE_WORDS).join(" ");
  const start = cutWords(words, TITLE_MAX - head.length - 2 - tail.length);
  return start ? `${head}: ${start}${tail}` : `${head} با معنی`;
}

/** The core and then each extra that still fits in 155 characters; a core that is too long is cut at a word boundary. */
function fit(core: string, extras: string[]): string {
  if (core.length > DESCRIPTION_MAX) return `${cutWords(core, DESCRIPTION_MAX - 1)}…`;
  return extras.reduce((text, extra) => (text.length < DESCRIPTION_MIN && (text + extra).length <= DESCRIPTION_MAX ? text + extra : text), core);
}

/**
 * The first couplet and «، با معنی بیت به بیت و خوانش.», 120 to 155 characters. A short couplet gets the poem's name in front, then a longer ending;
 * a long one is cut at a word boundary before the ending.
 */
export function poemDescription(short: string, poet: string, couplet: { m1: string; m2: string }): string {
  const text = stripMarks(couplet.m2 ? `${couplet.m1} ${couplet.m2}` : couplet.m1);
  const endings = ["، با معنی بیت به بیت و خوانش.", "، با متن کامل، معنی بیت به بیت و خوانش؛ بخون، گوش بده و بازی کن."];
  const heads = ["", `${short} ${poet}: `];
  for (const [head, end] of [[0, 0], [1, 0], [1, 1]] as const) {
    const whole = `${heads[head]}${text}${endings[end]}`;
    if (whole.length >= DESCRIPTION_MIN) {
      if (whole.length <= DESCRIPTION_MAX) return whole;
      return `${cutWords(`${heads[head]}${text}`, DESCRIPTION_MAX - endings[end]!.length - 1)}…${endings[end]}`;
    }
  }
  return `${heads[1]}${text}${endings[1]}`;
}

export const sectionTitle = (view: SectionView): string => `${view.title}${view.count ? `: همه‌ی ${persianNumber(view.count)} ${view.unit}` : ""} · ${BRAND}`;

export const sectionDescription = (view: SectionView): string =>
  fit(`${view.title}: فهرست ${persianNumber(view.count)} ${view.unit} با متن کامل، معنی بیت به بیت و خوانش.`, [
    ` هر ${view.unit} رو بخون، گوش بده یا باهاش بازی کن.`,
    ` از ${view.poet.name}، روی یه بیت.`,
    ` شعرهای ${view.poet.nickname} به زبون ساده.`,
    " روی یه بیت.",
    " همین حالا بخون.",
  ]);

/** «دیوان حافظ: غزلیات با معنی و خوانش · یه بیت». `genre` is the name of the poet's main section («غزلیات») or a general word. */
export function poetTitle(view: PoetView): string {
  const genre = mainGenre(view);
  const long = `دیوان ${view.poet.nickname}: ${genre} با معنی و خوانش · ${BRAND}`;
  return long.length <= 70 ? long : `دیوان ${view.poet.nickname} با معنی و خوانش · ${BRAND}`;
}

/** The title of the poet's biggest section in the library («غزلیات»), else of the first book, else «شعرها». */
export function mainGenre(view: PoetView): string {
  const book = view.books[0];
  if (!book) return "شعرها";
  const biggest = [...book.chips].sort((a, b) => numberOf(b.count) - numberOf(a.count))[0];
  return biggest ? biggest.title : book.title;
}
const numberOf = (count = ""): number => Number(count.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/\D.*$/, "")) || 0;

const years = (poet: PoetView["poet"]): string => (poet.birthYear && poet.deathYear ? ` (${persianNumber(poet.birthYear)} تا ${persianNumber(poet.deathYear)} قمری)` : "");

export const poetDescription = (view: PoetView): string => {
  const { poet } = view;
  return fit(`${poet.name}${years(poet)}: دیوان کامل ${poet.nickname} با متن شعرها، معنی بیت به بیت و خوانش.`, [
    ` بخون، گوش بده و با بیت‌های ${poet.nickname} بازی کن.`,
    ` شعرهای ${poet.nickname} به زبون ساده، روی یه بیت.`,
    ` همه‌ی کتاب‌ها و بخش‌های ${poet.nickname} یه‌جاست.`,
    " روی یه بیت.",
    " همین حالا بخون.",
  ]);
};

const OPEN_GRAPH = { siteName: BRAND, locale: "fa_IR", type: "website" } as const;

function page(path: string, title: string, description: string, type: "website" | "article" = "website"): Metadata {
  return { title: { absolute: title }, description, alternates: { canonical: path }, openGraph: { ...OPEN_GRAPH, type, title, description, url: path } };
}

export const poetMetadata = (view: PoetView): Metadata => page(`/${view.poet.slug}`, poetTitle(view), poetDescription(view));
export const sectionMetadata = (view: SectionView): Metadata => page(view.path, sectionTitle(view), sectionDescription(view));

export function poemMetadata(view: PoemView): Metadata {
  const { poem, poet } = view;
  const first = poem.couplets[0] ?? { m1: "", m2: "" };
  const short = shortTitle(poem.title);
  return page(poem.path, poemTitle(short, poet.nickname, first.m1), poemDescription(short, poet.nickname, first), "article");
}

export const NOT_FOUND_METADATA: Metadata = { title: { absolute: "این صفحه پیدا نشد · یه بیت" }, robots: { index: false } };
export const POETS_TITLE = "شاعرهای فارسی: دیوان کامل با معنی · یه بیت";
export const POETS_DESCRIPTION = "دیوان حافظ، سعدی، مولانا، فردوسی، خیام و ده‌ها شاعر دیگه با متن کامل، معنی بیت به بیت و خوانش؛ هر شاعر یه صفحه داره، هر شعر هم.";
export const POETS_METADATA: Metadata = page("/poets", POETS_TITLE, POETS_DESCRIPTION);
