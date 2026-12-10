import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/(fa)/games/page";
import { GameGrid } from "../components/games/GameGrid";
import { GamesPage } from "../components/games/GamesPage";
import { GAMES_DESCRIPTION, GAMES_TITLE, gamesFaq } from "../lib/games/copy";
import { pickPuzzle } from "../lib/games/dailyPuzzle";
import { wordsOf } from "../lib/games/letters";
import { DAILY_TRIES, todayPuzzle } from "../lib/games/today";
import { readData } from "../lib/data";
import { GAMES, webApp } from "../lib/home/games";
import type { DeckCouplet } from "../lib/home/types";
import { DESCRIPTION_MAX, DESCRIPTION_MIN, TITLE_MAX } from "../lib/poetry/seo";
import { tehranDayNumber } from "../lib/tehran";
import { pickPuzzle as appPickPuzzle } from "../../webapp/lib/games/dailyPuzzle";
import { GameDeck, parseDeck } from "../../webapp/lib/games/couplet";
import { TehranDay } from "../../webapp/lib/games/tehranDay";
import { DailyGame } from "../../webapp/lib/games/dailyGame";
import { playableKinds } from "../../webapp/lib/games/kinds";

const html = (node: React.ReactElement) => renderToStaticMarkup(node);
const deck = readData<DeckCouplet[]>("games.json");
const jsonLd = (markup: string) => [...markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1]!.replace(/\\u003c/g, "<")));

describe("the daily puzzle picker", () => {
  it("gives what the phone and the web app give for fixed Tehran days", () => {
    // The cases of apps/webapp/test/games-daily.test.ts, worked out with the Swift code on the same games.json.
    const phone: [number, string, number, string, number][] = [
      [20_000, "/ferdousi/shahname/fereydoon/sh10", 3, "پیش", 4],
      [20_001, "/rahi/ghazalha1/sh12", 2, "آشنای", 5],
      [20_414, "/eraghi/divane/ghazale/sh288", 2, "اینک", 4],
      [5, "/khayyam/robaee/sh112", 1, "مغز", 0],
      [20_797, "/ferdousi/shahname/qmars/sh2", 2, "پدر", 4],
      [20_806, "/saadi/divan/ghazals/sh103", 0, "غلام", 3],
      [20_850, "/hafez/ghazal/sh103", 0, "روز", 0],
      [21_169, "/hatef/divan-hatef/ghazal-hatef/sh77", 2, "خوش", 3],
    ];
    for (const [day, poem, index, word, wordIndex] of phone) {
      const puzzle = pickPuzzle(day, deck)!;
      expect([puzzle.couplet.poem, puzzle.couplet.index, puzzle.word, puzzle.wordIndex]).toEqual([poem, index, word, wordIndex]);
    }
  });

  it("never hides a word that is also elsewhere in the couplet", () => {
    const couplet = { ...deck[0]!, m1: "خانه‌ی دوست کجاست", m2: "آن خانه، بیا بیا ای دوست" };
    const words = new Set(Array.from({ length: 100 }, (_, day) => pickPuzzle(day, [couplet])!.word));
    expect(words).toEqual(new Set(["کجاست"])); // every word of the second hemistich is there twice
  });

  it("is the web app's own pick for 600 days, and for two years of the real ones", () => {
    const appDeck = parseDeck(deck, () => "");
    expect(appDeck).toBeInstanceOf(GameDeck);
    const days = Array.from({ length: 600 }, (_, index) => 20_000 + index).concat(Array.from({ length: 730 }, (_, index) => 20_797 + index));
    for (const day of days) {
      const ours = pickPuzzle(day, deck)!;
      const theirs = appPickPuzzle(new TehranDay(day), appDeck)!;
      expect([ours.couplet.poem, ours.couplet.index, ours.word, ours.wordIndex, ours.inSecondHemistich, ours.letterCount]).toEqual([
        theirs.couplet.poem,
        theirs.couplet.index,
        theirs.word,
        theirs.wordIndex,
        theirs.inSecondHemistich,
        theirs.letters.length,
      ]);
    }
  });

  it("gives as many tries as the web app's game", () => {
    expect(DAILY_TRIES).toBe(DailyGame.maxTries);
  });

  it("gives no puzzle for an empty deck", () => {
    expect(pickPuzzle(5, [])).toBeUndefined();
  });

  it("changes at Tehran midnight, not at UTC midnight", () => {
    const before = new Date("2026-11-30T20:29:59Z"); // 23:59:59 in Tehran
    const after = new Date("2026-11-30T20:30:00Z"); // 00:00:00 the next day
    expect(tehranDayNumber(after)).toBe(tehranDayNumber(before) + 1);
    expect(todayPuzzle(before)!.chip).toBe(todayPuzzle(new Date("2026-11-30T09:00:00Z"))!.chip);
    expect(todayPuzzle(after)!.chip).not.toBe(todayPuzzle(before)!.chip);
    expect(todayPuzzle(new Date("2026-11-30T23:00:00Z"))!.chip).toBe(todayPuzzle(after)!.chip);
  });

  it("names the day in the Persian calendar with the web app's number of tries", () => {
    expect(todayPuzzle(new Date("2026-12-01T09:00:00Z"))!.chip).toBe("معمای امروز · ۱۰ آذر · ۳ فرصت");
  });
});

describe("the page never holds the answer", () => {
  const today = tehranDayNumber(new Date());
  const textOf = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const noonOf = (day: number) => new Date((day * 86_400 - 12_600 + 43_200) * 1000);

  it("shows slots for the hidden word, never the word, the whole hemistich or the other one, for the days around today", () => {
    expect(today).toBeGreaterThan(20_700); // the range below must cover the real day
    for (let day = today - 60; day <= today + 10; day++) {
      const puzzle = pickPuzzle(day, deck)!;
      const markup = html(<GamesPage storeId="" date={noonOf(day)} />);
      const poem = markup.match(/<p class="s-daily-poem">(.*?)<\/p>/)![1]!;
      const words = [...poem.matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1]);
      expect(words, `day ${day}`).not.toContain(puzzle.word);
      expect(poem.match(/<i><\/i>/g), `day ${day}`).toHaveLength(puzzle.letterCount);
      const whole = [textOf(markup), ...jsonLd(markup).map((data) => JSON.stringify(data))];
      for (const hemistich of [puzzle.couplet.m1, puzzle.couplet.m2]) {
        for (const text of whole) expect(text, `day ${day}`).not.toContain(hemistich.replace(/\s+/g, " ").trim());
      }
    }
  });

  it("is today's puzzle, the one the web app picks for today", () => {
    const shown = todayPuzzle(new Date())!;
    const theirs = appPickPuzzle(new TehranDay(today), parseDeck(deck, () => ""))!;
    expect(shown.pieces.findIndex((piece) => "slots" in piece)).toBe(theirs.wordIndex);
    expect(shown.pieces).toHaveLength(wordsOf(theirs.inSecondHemistich ? theirs.couplet.m2 : theirs.couplet.m1).length);
  });
});

describe("the nine games", () => {
  const webappGames = join(__dirname, "../../webapp/app/(shell)/games");
  const routed = new Set<string>(playableKinds); // the pages of `games/[kind]` (the daily and the jigsaw have their own folders)

  it("are nine, all pages under app.yebeyt.com/games/", () => {
    expect(GAMES).toHaveLength(9);
    for (const { path } of GAMES) expect(webApp(path)).toMatch(/^https:\/\/app\.yebeyt\.com\/games\/[a-z]+(\?game=(mosh|duel))?$/);
  });

  it("each is a route the web app has", () => {
    for (const { path } of GAMES) {
      const name = path.split("/")[2]!.split("?")[0]!;
      expect(existsSync(join(webappGames, name, "page.tsx")) || routed.has(name), path).toBe(true);
    }
    expect(existsSync(join(webappGames, "[kind]", "page.tsx"))).toBe(true);
  });

  it("are whole-card links; the two with a friend say they need an account", () => {
    const markup = html(<GameGrid />);
    expect(markup.match(/<a /g)).toHaveLength(9);
    for (const { path } of GAMES) expect(markup).toContain(`href="https://app.yebeyt.com${path}"`);
    expect(GAMES.filter((game) => game.friends).map((game) => game.key)).toEqual(["mosh", "duel"]);
    expect(markup.match(/روی وب، با حساب/g)).toHaveLength(2);
    expect(markup.match(/روی وب بازی کن/g)).toHaveLength(7);
  });
});

describe("the games page", () => {
  const markup = html(<GamesPage storeId="" date={new Date("2026-12-01T09:00:00Z")} />);

  it("has one H1, the mosh band, the daily button and three questions", () => {
    expect(markup.match(/<h1/g)).toHaveLength(1);
    expect(markup).toContain('id="mosh"');
    expect(markup).toContain('href="https://app.yebeyt.com/games/daily"');
    expect(markup).toContain('href="https://app.yebeyt.com/games/lobby?game=mosh"');
    expect(markup.slice(markup.indexOf('class="s-faq"')).match(/<details/g)).toHaveLength(3);
  });

  it("writes breadcrumbs and the FAQ as JSON-LD", () => {
    const types = jsonLd(markup).map((data) => data["@type"]);
    expect(types).toEqual(expect.arrayContaining(["BreadcrumbList", "FAQPage", "WebSite", "Organization"]));
  });

  it("shows no store button without an App Store id and does not call the app one", () => {
    expect(markup).not.toContain("apps.apple.com");
    expect(gamesFaq("").map((item) => item.a).join(" ")).not.toContain("توی اپ");
    expect(gamesFaq("6837700208")[1]!.a).toContain("توی اپ");
    expect(html(<GamesPage storeId="6837700208" />)).toContain("apps.apple.com/app/id6837700208");
  });

  it("follows the SEO rules", () => {
    expect(GAMES_TITLE.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(GAMES_DESCRIPTION.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(GAMES_DESCRIPTION.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(metadata.alternates?.canonical).toBe("/games");
    expect(metadata.description).toBe(GAMES_DESCRIPTION);
  });
});
