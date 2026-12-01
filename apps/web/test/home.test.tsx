import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/(fa)/page";
import { HomePage } from "../components/home/HomePage";
import { JsonLd } from "../components/site/JsonLd";
import { Download } from "../components/home/Download";
import { Today } from "../components/home/Today";
import { Footer } from "../components/site/Footer";
import { Qr, qrPath } from "../components/site/Qr";
import { SoonLine } from "../components/site/SoonLine";
import { StoreButton } from "../components/site/StoreButton";
import { WebButton } from "../components/site/WebButton";
import { GameGrid } from "../components/games/GameGrid";
import { readData } from "../lib/data";
import { SEO_DESCRIPTION, SEO_TITLE, faqItems } from "../lib/home/copy";
import { FOOTER_POETS, FOOTER_READ } from "../lib/home/footer";
import { GAMES } from "../lib/home/games";
import { appJsonLd, faqJsonLd, frameJsonLd } from "../lib/home/jsonld";
import { hafezMostRead, pickMostRead } from "../lib/home/mostRead";
import { pickToday } from "../lib/home/today";
import type { DeckCouplet, IndexRow, Library } from "../lib/home/types";
import { persianNumber } from "../lib/persian";
import { tehranDayNumber } from "../lib/tehran";

const html = (node: React.ReactElement) => renderToStaticMarkup(node);
const jsonLd = (markup: string) => [...markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1]!.replace(/\\u003c/g, "<")));

describe("StoreButton", () => {
  it("renders nothing while there is no App Store id", () => {
    expect(html(<StoreButton storeId="" />)).toBe("");
  });

  it("is the board's button to the App Store page once there is an id", () => {
    const markup = html(<StoreButton storeId="6837700208" />);
    expect(markup).toContain('href="https://apps.apple.com/app/id6837700208"');
    expect(markup).toContain("دانلود از");
    expect(markup).toContain("اپ‌استور");
  });
});

describe("the soon line", () => {
  it("names the iPhone app too while it is not on the store", () => {
    expect(html(<SoonLine storeId="" />)).toContain("رایگان · بدون ثبت‌نام شروع کن · اپ آیفون و اندروید: به‌زودی");
  });

  it("names only Android once the app is on the store", () => {
    expect(html(<SoonLine storeId="6837700208" />)).toContain("رایگان · بدون ثبت‌نام شروع کن · اندروید: به‌زودی");
  });
});

describe("the Today card's first button", () => {
  const poet = { slug: "hafez", name: "حافظ", color: "#000" };
  const couplet = (poem: string): DeckCouplet => ({ poem, index: 0, m1: "a", m2: "b", meaning: "", poet: "hafez" });
  const label = (poem: string) => html(<Today couplet={couplet(poem)} poet={poet} dateLine="x" />);

  it("says «کل غزل» for a ghazal and «کل شعر» for any other poem", () => {
    expect(label("/hafez/ghazal/sh3")).toContain("کل غزل");
    expect(label("/ferdousi/shahnameh/sh1/sh2")).toContain("کل شعر");
    expect(label("/ferdousi/shahnameh/sh1/sh2")).not.toContain("کل غزل");
    expect(label("/khayyam/robaee/sh4")).toContain("کل شعر");
    for (const path of ["/saadi/divan/ghazals/sh1", "/attar/ghazal-attar/sh2", "/moulavi/shams/ghazalsh/sh3"]) expect(label(path), path).toContain("کل غزل");
  });
});

describe("the download section", () => {
  it("names the App Store only once there is an id", () => {
    expect(html(<Download storeId="6837700208" />)).toContain("روی آیفون از اپ‌استور");
    const without = html(<Download storeId="" />);
    expect(without).not.toContain("از اپ‌استور");
    expect(without).toContain("اپ آیفون به‌زودی");
  });
});

describe("the QR code", () => {
  it("points to the web app without an id, and to the App Store with one", () => {
    expect(html(<Qr storeId="" />)).toContain(qrPath("https://app.yebeyt.com").path);
    expect(html(<Qr storeId="6837700208" />)).toContain(qrPath("https://apps.apple.com/app/id6837700208").path);
    expect(qrPath("https://app.yebeyt.com").path).not.toBe(qrPath("https://apps.apple.com/app/id6837700208").path);
  });
});

describe("today's couplet", () => {
  const deck = Array.from({ length: 1500 }, (_, i) => ({ poem: `/p/${i}`, index: 0, m1: "a", m2: "b", meaning: "", poet: "hafez" }) satisfies DeckCouplet);

  it("is the same for the whole Tehran day", () => {
    const morning = pickToday(deck, new Date("2026-11-30T20:30:00Z")); // 00:00 in Tehran
    expect(pickToday(deck, new Date("2026-12-01T00:00:00Z"))).toBe(morning); // UTC midnight is in the middle of the Tehran day
    expect(pickToday(deck, new Date("2026-12-01T20:29:59Z"))).toBe(morning); // 23:59:59 in Tehran
  });

  it("changes at Tehran midnight, not at UTC midnight", () => {
    const before = pickToday(deck, new Date("2026-11-30T20:29:59Z"));
    const after = pickToday(deck, new Date("2026-11-30T20:30:00Z"));
    expect(after).not.toBe(before);
    expect(pickToday(deck, new Date("2026-11-30T00:00:00Z"))).toBe(before);
    expect(pickToday(deck, new Date("2026-11-29T23:59:59Z"))).toBe(before);
  });

  it("goes by the Tehran day number modulo the deck", () => {
    const date = new Date("2026-11-30T09:00:00Z");
    expect(pickToday(deck, date)).toBe(deck[tehranDayNumber(date) % 1500]);
  });
});

describe("the most-read ghazals", () => {
  it("are the rows with the most recitations, the lower number first among equals", () => {
    const row = (n: number, recited: number): IndexRow => [n, 24, `sh${n}`, `first ${n}`, 7, "", recited];
    expect(pickMostRead([row(5, 3), row(2, 9), row(9, 9), row(1, 1)], "/hafez/ghazal", 3)).toEqual([
      { number: 2, first: "first 2", path: "/hafez/ghazal/sh2" },
      { number: 9, first: "first 9", path: "/hafez/ghazal/sh9" },
      { number: 5, first: "first 5", path: "/hafez/ghazal/sh5" },
    ]);
  });

  it("are eight of the 495 in the data, all ghazals of Hafez", () => {
    const { top, total } = hafezMostRead();
    expect(total).toBe(495);
    expect(top).toHaveLength(8);
    for (const { path, first } of top) {
      expect(path).toMatch(/^\/hafez\/ghazal\/sh\d+$/);
      expect(first.length).toBeGreaterThan(5);
    }
  });
});

describe("structured data", () => {
  it("says on every page what the site and its search are, and who runs it", () => {
    const [site, organization] = frameJsonLd();
    expect(site).toMatchObject({ "@type": "WebSite", name: "یه بیت", url: "https://yebeyt.com", inLanguage: "fa" });
    expect(site!["potentialAction"]).toMatchObject({ "@type": "SearchAction", target: "https://app.yebeyt.com/explore/search?q={search_term_string}" });
    expect(organization).toMatchObject({ "@type": "Organization", name: "یه بیت", email: "hello@yebeyt.com" });
  });

  it("gives the app the store links only with an id", () => {
    expect(appJsonLd("")).toMatchObject({ "@type": "MobileApplication", operatingSystem: "iOS", applicationCategory: "GameApplication", offers: { price: "0" } });
    expect(appJsonLd("")).not.toHaveProperty("installUrl");
    expect(appJsonLd("")).not.toHaveProperty("downloadUrl");
    expect(appJsonLd("123")).toMatchObject({ installUrl: "https://apps.apple.com/app/id123", downloadUrl: "https://apps.apple.com/app/id123" });
  });

  it("is on the home page: the site, the organization, the app and the questions", () => {
    const types = jsonLd(html(<HomePage storeId="" date={new Date("2026-11-30T09:00:00Z")} />)).map((d) => d["@type"]);
    expect(types).toEqual(["WebSite", "Organization", "MobileApplication", "FAQPage"]);
  });

  it("writes every question of the page, and escapes < so a text can't close the script", () => {
    const items = faqItems("", 495);
    const markup = html(<HomePage storeId="" date={new Date("2026-11-30T09:00:00Z")} />);
    expect(jsonLd(markup).at(-1)).toEqual(faqJsonLd(items));
    for (const [, body] of markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) expect(body).not.toContain("<");
    expect(html(<JsonLd data={{ text: "</script><b>" }} />)).not.toMatch(/<\/script><b>/);
  });
});

describe("the home page's text", () => {
  it("has a title under 60 characters, exactly as the SEO board says", () => {
    expect(SEO_TITLE).toBe("یه بیت · فال حافظ، شعر فارسی و بازی با شعر");
    expect(SEO_TITLE.length).toBeLessThan(60);
    expect(metadata.title).toEqual({ absolute: SEO_TITLE });
  });

  it("has a description of 120 to 155 characters", () => {
    expect(SEO_DESCRIPTION.length).toBeGreaterThanOrEqual(120);
    expect(SEO_DESCRIPTION.length).toBeLessThanOrEqual(155);
    expect(metadata.description).toBe(SEO_DESCRIPTION);
  });

  it("has canonical / and the two languages", () => {
    expect(metadata.alternates).toEqual({ canonical: "/", languages: { fa: "/", en: "/en" } });
  });
});

describe("the home page", () => {
  const date = new Date("2026-11-30T09:00:00Z");
  const markup = html(<HomePage storeId="" date={date} />);

  it("has one h1 and the sections as h2", () => {
    expect(markup.match(/<h1[ >]/g)).toHaveLength(1);
    expect(markup.match(/<h2[ >]/g)!.length).toBeGreaterThanOrEqual(8);
  });

  it("has no store button until the app has an id, and the white web button on the games card", () => {
    expect(markup).not.toContain("s-store");
    expect(markup).toContain("روی وب، با حساب");
  });

  it("shows the 48 poets as the library says, and none of the poets we may not show", () => {
    const poets = readData<Library>("library.json").poets;
    expect(markup).toContain(`همه‌ی ${persianNumber(poets.length)} شاعر`);
    for (const { slug, name } of poets.slice(0, 8)) {
      expect(markup).toContain(`href="/${slug}"><span class="s-face"`);
      expect(markup).toContain(`<span>${name}</span>`);
    }
    for (const name of ["فروغ", "سهراب", "نیما"]) expect(markup).not.toContain(name);
  });

  it("opens only the web app pages it knows", () => {
    const allowed = new Set(["", ...GAMES.map((g) => g.path), "/games", "/explore/search"]);
    const paths = [...markup.matchAll(/href="https:\/\/app\.yebeyt\.com([^"]*)"/g)].map((m) => m[1]!.replaceAll("&amp;", "&"));
    expect(paths.length).toBeGreaterThan(10);
    for (const path of paths) expect(allowed.has(path) || /^\/games\/jigsaw\?poem=\/[\w/-]+&c=\d+$/.test(path), path).toBe(true);
  });

  it("has the meaning of today's couplet in the HTML, with the AI label when it is AI's", () => {
    const deck = readData<DeckCouplet[]>("games.json");
    const today = pickToday(deck, date);
    expect(markup).toContain(today.m1);
    expect(markup).toContain(today.meaning);
    expect(markup.includes("با کمک هوش مصنوعی")).toBe(Boolean(today.ai));
  });
});

describe("the footer", () => {
  const poets = readData<Library>("library.json").poets;

  it("lists only poets we have", () => {
    for (const { slug, name } of FOOTER_POETS) expect(poets.find((p) => p.slug === slug)?.name, slug).toBe(name);
  });

  it("links the most-read books by their Ganjoor paths", () => {
    const books = readData<Library>("library.json").books.flatMap((b) => [b.path, ...(b.sections ?? []).map((s) => s.path)]);
    for (const { href } of FOOTER_READ.filter((r) => r.href !== "/fal")) expect(books, href).toContain(href);
  });

  it("names no poet of the board that is still under copyright", () => {
    const markup = html(<Footer />);
    for (const name of ["فروغ", "سهراب", "نیما"]) expect(markup).not.toContain(name);
    expect(markup).toContain("© ۱۴۰۵ یه بیت");
    expect(markup).toContain('href="https://ganjoor.net"');
  });
});

describe("the counted buttons", () => {
  it("name their event and carry no data", () => {
    expect(html(<StoreButton storeId="6837700208" />)).toContain('data-umami-event="store"');
    expect(html(<WebButton href="https://app.yebeyt.com" />)).toContain('data-umami-event="web-play"');
    expect(html(<WebButton href="https://app.yebeyt.com" />)).not.toMatch(/data-umami-event-/);
    expect(html(<GameGrid />).match(/data-umami-event="web-play"/g)).toHaveLength(GAMES.length);
  });
});
