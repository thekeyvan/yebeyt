import { describe, expect, it } from "vitest";
import { drainSeconds, FalHold, holdSeconds } from "../lib/fal/hold";
import { FalHistory, historyKey, historyLimit, sampleFalPaths } from "../lib/fal/history";
import { ghazalNumber, makeResult, pickGhazal, shareText } from "../lib/fal/ghazal";
import { firstSentence, parseReadings } from "../lib/fal/readings";
import { TehranDay } from "../lib/games/tehranDay";
import type { IndexedPoem } from "../lib/library/bookIndex";

const at = (seconds: number) => 1_000_000 + seconds * 1000;

describe("FalHold", () => {
  it("fills over two seconds and completes once", () => {
    let hold = FalHold.idle.press(at(0));
    let step = hold.advance(at(1));
    hold = step.hold;
    expect(step.completed).toBe(false);
    expect(hold.progress).toBeCloseTo(0.5, 3);
    step = hold.advance(at(2));
    hold = step.hold;
    expect(step.completed).toBe(true);
    expect(hold.progress).toBe(1);
    expect(hold.isDone).toBe(true);
    expect(hold.advance(at(3)).completed).toBe(false); // told once
    expect(hold.release(at(3)).completed).toBe(false);
    expect(holdSeconds).toBe(2);
  });

  it("drains back to zero when let go early, with no penalty", () => {
    let hold = FalHold.idle.press(at(0)).advance(at(1.2)).hold;
    const released = hold.release(at(1.2));
    expect(released.completed).toBe(false);
    hold = released.hold;
    expect(hold.isActive).toBe(true);
    expect(hold.progress).toBeGreaterThan(0.55);
    hold = hold.advance(at(1.2 + drainSeconds / 2)).hold;
    expect(hold.progress).toBeGreaterThan(0);
    expect(hold.progress).toBeLessThan(0.35);
    hold = hold.advance(at(1.2 + drainSeconds)).hold;
    expect(hold.progress).toBe(0);
    expect(hold.isActive).toBe(false);
    expect(hold.isDone).toBe(false);
    hold = hold.press(at(5)).advance(at(6)).hold; // starts over from nothing
    expect(hold.progress).toBeCloseTo(0.5, 3);
  });

  it("starts over when pressed while it drains", () => {
    let hold = FalHold.idle.press(at(0)).release(at(1)).hold;
    hold = hold.press(at(1.1));
    expect(hold.progress).toBe(0);
    expect(hold.advance(at(3.1)).completed).toBe(true);
  });

  it("completes on a release after the end", () => {
    const released = FalHold.idle.press(at(0)).release(at(2.5));
    expect(released.completed).toBe(true);
    expect(released.hold.isDone).toBe(true);
  });

  it("grows the haptics from light to medium to success", () => {
    expect(FalHold.idle.pulse).toBe(0);
    let hold = FalHold.idle.press(at(0));
    expect(hold.pulse).toBe(1);
    hold = hold.advance(at(1.1)).hold;
    expect(hold.pulse).toBe(2);
    hold = hold.advance(at(2)).hold;
    expect(hold.pulse).toBe(3);
  });

  it("opens at once for «باز کن», and resets", () => {
    const done = FalHold.idle.finish();
    expect(done.isDone).toBe(true);
    expect(done.progress).toBe(1);
    expect(done.reset().isDone).toBe(false);
    expect(done.press(at(0)).isDone).toBe(true); // a full ring is not pressed again
  });
});

function memory() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

describe("FalHistory", () => {
  it("adds a fal with its day and poem, newest first", () => {
    const history = new FalHistory(memory());
    history.add("/hafez/ghazal/sh1", new TehranDay(20_400));
    history.add("/hafez/ghazal/sh255", new TehranDay(20_401));
    expect(history.snapshot().map((entry) => entry.poemPath)).toEqual(["/hafez/ghazal/sh255", "/hafez/ghazal/sh1"]);
    expect(history.snapshot()[0]?.date).toBe(new TehranDay(20_401).key);
  });

  it("keeps the same ghazal on the same day once, at the top", () => {
    const history = new FalHistory(memory());
    history.add("/hafez/ghazal/sh1", new TehranDay(20_400));
    history.add("/hafez/ghazal/sh2", new TehranDay(20_400));
    history.add("/hafez/ghazal/sh1", new TehranDay(20_400));
    expect(history.snapshot().map((entry) => entry.poemPath)).toEqual(["/hafez/ghazal/sh1", "/hafez/ghazal/sh2"]);
  });

  it("keeps only the newest hundred", () => {
    const storage = memory();
    const history = new FalHistory(storage);
    for (let number = 0; number < historyLimit + 5; number++) history.add(`/hafez/ghazal/sh${number}`, new TehranDay(20_000 + number));
    expect(history.snapshot()).toHaveLength(historyLimit);
    expect(history.snapshot()[0]?.poemPath).toBe(`/hafez/ghazal/sh${historyLimit + 4}`);
    expect(history.snapshot().at(-1)?.poemPath).toBe("/hafez/ghazal/sh5");
    expect(new FalHistory(storage).snapshot()).toHaveLength(historyLimit);
  });

  it("is kept in the browser, and holds nothing but the day and the poem", () => {
    const storage = memory();
    new FalHistory(storage).add("/hafez/ghazal/sh7", new TehranDay(20_400));
    expect(new FalHistory(storage).snapshot().map((entry) => entry.poemPath)).toEqual(["/hafez/ghazal/sh7"]);
    const saved = JSON.parse(storage.getItem(historyKey)!) as Record<string, unknown>[];
    expect(new Set(saved.flatMap((entry) => Object.keys(entry)))).toEqual(new Set(["date", "poemPath"]));
  });

  it("ignores what is not a fal in the saved list", () => {
    const storage = memory();
    storage.setItem(historyKey, JSON.stringify([{ date: "2026-11-23", poemPath: "/hafez/ghazal/sh1" }, { date: 3 }, "x"]));
    expect(new FalHistory(storage).snapshot()).toHaveLength(1);
  });

  it("seeds past fals on different days ending today", () => {
    const history = new FalHistory(memory());
    history.seed(4, sampleFalPaths, new TehranDay(20_400));
    expect(history.snapshot()).toHaveLength(4);
    expect(new Set(history.snapshot().map((entry) => entry.date)).size).toBe(4);
    expect(history.snapshot()[0]?.date).toBe(new TehranDay(20_400).key);
  });
});

const indexed = (number: number): IndexedPoem => ({ id: number, catId: 1, path: `/hafez/ghazal/sh${number}`, first: `مصراع ${number}`, couplets: 7, rhyme: "ور", recitations: 3, number, searchText: "", rhymeKey: [] });

describe("the ghazal", () => {
  it("has the number of its path", () => {
    expect(ghazalNumber("/hafez/ghazal/sh255")).toBe(255);
    expect(ghazalNumber("/hafez/ghazal/other")).toBeUndefined();
  });

  it("picks the fixed number, else one of them", () => {
    const poems = [1, 2, 3, 4, 5].map(indexed);
    expect(pickGhazal(poems, 3)?.path).toBe("/hafez/ghazal/sh3");
    expect(pickGhazal(poems, 99)).toBeUndefined();
    expect(pickGhazal(poems, undefined, () => 0.99)?.path).toBe("/hafez/ghazal/sh5");
    expect(pickGhazal([], undefined)).toBeUndefined();
  });

  it("makes the result with the tag, the first couplet, the next two and the reading", () => {
    const couplets = [0, 1, 2, 3, 4].map((index) => ({ m1: `الف${index}`, m2: `ب${index}` }));
    const result = makeResult("/hafez/ghazal/sh255", { id: 1, title: "غزل شمارهٔ ۲۵۵", path: "/hafez/ghazal/sh255", couplets }, "معنی", 2);
    expect(result.tag).toBe("حافظ · غزل ۲۵۵");
    expect(result.first).toEqual(couplets[0]);
    expect(result.next).toEqual([couplets[1], couplets[2]]);
    expect(result.reading).toBe("معنی");
    expect(result.canListen).toBe(true);
    expect(shareText(result)).toBe("الف0\nب0\n— حافظ · غزل ۲۵۵\nyebeyt.com");
  });

  it("has no listen button without a recitation, and no reading card without a reading", () => {
    const result = makeResult("/hafez/ghazal/sh1", { id: 1, title: "غزل شمارهٔ ۱", path: "/hafez/ghazal/sh1", couplets: [{ m1: "الف", m2: "ب" }] }, undefined, 0);
    expect(result.canListen).toBe(false);
    expect(result.reading).toBeUndefined();
    expect(result.next).toEqual([]);
  });
});

describe("the readings", () => {
  it("finds a reading by path and nothing else", () => {
    const readings = parseReadings({ "/hafez/ghazal/sh1": "معنی", "/hafez/ghazal/sh2": 3 });
    expect(readings.get("/hafez/ghazal/sh1")).toBe("معنی");
    expect(readings.get("/hafez/ghazal/sh2")).toBeUndefined();
    expect(parseReadings(null).size).toBe(0);
  });

  it("stops the first sentence at the first full stop", () => {
    expect(firstSentence("هر چی رفته برمی‌گرده. صبر کن.")).toBe("هر چی رفته برمی‌گرده.");
    expect(firstSentence("بدون نقطه")).toBe("بدون نقطه");
    expect(firstSentence("آیا برمی‌گرده؟ شاید.")).toBe("آیا برمی‌گرده؟");
  });
});

describe("the story card", () => {
  it("draws the couplet, one sentence and the site, and nothing else", async () => {
    const { drawFalStoryCard } = await import("../lib/fal/story");
    const drawn: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, name: string) => (name === "measureText" ? (text: string) => ({ width: text.length * 5 }) : name === "fillText" ? (text: string) => void drawn.push(text) : (target[name] ?? (() => {}))),
      set: (target, name: string, value) => ((target[name] = value), true),
    }) as unknown as CanvasRenderingContext2D;
    drawFalStoryCard(ctx, { m1: "الف", m2: "ب" }, "یه جمله.");
    expect(drawn).toEqual(["فال من از حافظ", "الف", "ب", "یه جمله.", "yebeyt.com · یه بیت"]);
    drawn.length = 0;
    drawFalStoryCard(ctx, { m1: "الف", m2: "ب" }, undefined);
    expect(drawn).toEqual(["فال من از حافظ", "الف", "ب", "yebeyt.com · یه بیت"]);
  });
});
