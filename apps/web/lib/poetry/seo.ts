// Titles, descriptions and metadata of the poet, section and poem pages (the rules of the SiteSEO board).
import type { Metadata } from "next";
import { persianNumber } from "../persian";
import { HOME_SHARE, pageShare, poetShare, withShare, type ShareImage } from "../share";
import type { PoemView, PoetView, SectionView } from "./pages";
import { cutWords, shortTitle, stripMarks } from "./text";

/** A title is under 60 characters; a description is between the two others. */
export const TITLE_MAX = 59;
/** The title keeps this many words of the first hemistich, as the board does. */
const TITLE_WORDS = 4;
export const DESCRIPTION_MIN = 120;
export const DESCRIPTION_MAX = 155;

const BRAND = "یه بیت";

/** What a page may promise: meanings of every couplet, a recitation. Nothing is promised that the page does not have. */
export type Offer = { meaning: boolean; recited: boolean };

/** «معنی بیت به بیت و خوانش»: the promised parts joined; empty when there are none. */
const partsOf = ({ meaning, recited }: Offer): string => [meaning && "معنی بیت به بیت", recited && "خوانش"].filter(Boolean).join(" و ");
/** «با معنی بیت به بیت و خوانش», or «با متن کامل» when nothing else is promised. */
const withParts = (offer: Offer): string => (partsOf(offer) ? `با ${partsOf(offer)}` : "با متن کامل");

/**
 * «غزل ۳ حافظ: اگر آن ترک شیرازی… با معنی»: the start of the first hemistich (four words at most) is cut at a word boundary to keep the title under
 * 60 characters; when even the name leaves no room, the name is cut instead. «با معنی» only when the poem has meanings.
 */
export function poemTitle(short: string, poet: string, firstHemistich: string, { meaning }: Pick<Offer, "meaning"> = { meaning: true }): string {
  const tail = meaning ? "… با معنی" : "… متن کامل";
  const bare = meaning ? " با معنی" : " متن کامل";
  const head = cutWords(`${short} ${poet}`, TITLE_MAX - bare.length) || `${short} ${poet}`.slice(0, TITLE_MAX - bare.length);
  const words = stripMarks(firstHemistich).replace(/[،؛:؟!?«»]+/g, "").split(" ").slice(0, TITLE_WORDS).join(" ");
  const start = cutWords(words, TITLE_MAX - head.length - 2 - tail.length);
  return start ? `${head}: ${start}${tail}` : `${head}${bare}`;
}

/** The core and then each extra that still fits in 155 characters; a core that is too long is cut at a word boundary. */
function fit(core: string, extras: string[]): string {
  if (core.length > DESCRIPTION_MAX) return `${cutWords(core, DESCRIPTION_MAX - 1)}…`;
  return extras.reduce((text, extra) => (text.length < DESCRIPTION_MIN && (text + extra).length <= DESCRIPTION_MAX ? text + extra : text), core);
}

/**
 * The first couplet and «، با معنی بیت به بیت و خوانش.», 120 to 155 characters. A short couplet gets the poem's name in front, then a longer ending;
 * a long one is cut at a word boundary before the ending. The ending names only what the poem has.
 */
export function poemDescription(short: string, poet: string, couplet: { m1: string; m2: string }, offer: Offer = { meaning: true, recited: true }): string {
  const text = stripMarks(couplet.m2 ? `${couplet.m1} ${couplet.m2}` : couplet.m1);
  const parts = partsOf(offer);
  const endings = [`، ${withParts(offer)}.`, `، با متن کامل${parts ? `، ${parts}` : ""}؛ بخون${offer.recited ? "، گوش بده" : ""} و بازی کن.`];
  const heads = ["", `${short} ${poet}: `];
  for (const [head, end] of [[0, 0], [1, 0], [1, 1]] as const) {
    const whole = `${heads[head]}${text}${endings[end]}`;
    if (whole.length >= DESCRIPTION_MIN) {
      if (whole.length <= DESCRIPTION_MAX) return whole;
      return `${cutWords(`${heads[head]}${text}`, DESCRIPTION_MAX - endings[end]!.length - 1)}…${endings[end]}`;
    }
  }
  return fit(`${heads[1]}${text}${endings[1]}`, [" روی یه بیت بخونش و نگهش دار.", " متن شعر از گنجور.", " روی یه بیت."]);
}

export const sectionTitle = (view: SectionView): string => `${view.title}${view.count ? `: همه‌ی ${persianNumber(view.count)} ${view.unit}` : ""} · ${BRAND}`;

const sectionOffer = (view: SectionView): Offer => ({ meaning: view.rows.some((r) => r.meaning), recited: view.rows.some((r) => r.recited) });

export const sectionDescription = (view: SectionView): string =>
  fit(`${view.title}: فهرست ${persianNumber(view.count)} ${view.unit} با متن کامل${partsOf(sectionOffer(view)) ? `، ${partsOf(sectionOffer(view))}` : ""}.`, [
    ` هر ${view.unit} رو بخون${view.rows.some((r) => r.recited) ? "، گوش بده" : ""} یا باهاش بازی کن.`,
    ` از ${view.poet.name}، روی یه بیت.`,
    ` شعرهای ${view.poet.nickname} به زبون ساده.`,
    " روی یه بیت.",
  ]);

/** «دیوان حافظ: غزلیات با معنی و خوانش · یه بیت». The ending names only what the poet's books have. */
export function poetTitle(view: PoetView): string {
  const ending = withParts(view.offer).replace("معنی بیت به بیت", "معنی");
  const long = `دیوان ${view.poet.nickname}: ${mainGenre(view)} ${ending} · ${BRAND}`;
  return long.length <= 70 ? long : `دیوان ${view.poet.nickname} ${ending} · ${BRAND}`;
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
  const { poet, offer } = view;
  const parts = partsOf(offer);
  return fit(`${poet.name}${years(poet)}: دیوان کامل ${poet.nickname} با متن شعرها${parts ? `، ${parts}` : ""}.`, [
    ` بخون${offer.recited ? "، گوش بده" : ""} و با بیت‌های ${poet.nickname} بازی کن.`,
    ` شعرهای ${poet.nickname} به زبون ساده، روی یه بیت.`,
    ` همه‌ی کتاب‌ها و بخش‌های ${poet.nickname} یه‌جاست.`,
    " روی یه بیت.",
    " همین حالا بخون.",
  ]);
};

const OPEN_GRAPH = { siteName: BRAND, locale: "fa_IR", type: "website" } as const;

/** A page's metadata with its sharing picture (the home's when none is given) and, with an App Store id, the app banner. */
export function page(path: string, title: string, description: string, type: "website" | "article" = "website", image: ShareImage = HOME_SHARE): Metadata {
  return withShare({ title: { absolute: title }, description, alternates: { canonical: path }, openGraph: { ...OPEN_GRAPH, type, title, description, url: path } }, path, image);
}

export const poetMetadata = (view: PoetView): Metadata => page(`/${view.poet.slug}`, poetTitle(view), poetDescription(view), "website", poetShare(view.poet.slug, view.poet.nickname));
export const sectionMetadata = (view: SectionView): Metadata => page(view.path, sectionTitle(view), sectionDescription(view), "website", pageShare(view.path, view.title));

export function poemMetadata(view: PoemView): Metadata {
  const { poem, poet } = view;
  const first = poem.couplets[0] ?? { m1: "", m2: "" };
  const short = shortTitle(poem.title);
  const meaning = poem.couplets.some((c) => c.meaning);
  const title = poemTitle(short, poet.nickname, first.m1, { meaning });
  return page(poem.path, title, poemDescription(short, poet.nickname, first, { meaning, recited: view.recited }), "article", pageShare(poem.path, `${short} ${poet.nickname}`));
}

export const NOT_FOUND_METADATA: Metadata = { title: { absolute: "این صفحه پیدا نشد · یه بیت" }, robots: { index: false } };
export const POETS_TITLE = "شاعرهای فارسی: دیوان کامل با معنی · یه بیت";
export const POETS_DESCRIPTION = "دیوان حافظ، سعدی، مولانا، فردوسی، خیام و ده‌ها شاعر دیگه با متن کامل، معنی بیت به بیت و خوانش؛ هر شاعر یه صفحه داره، هر شعر هم.";
export const POETS_METADATA: Metadata = page("/poets", POETS_TITLE, POETS_DESCRIPTION);
