import { describe, expect, test } from "vitest";
import { closestName, distance } from "../lib/library/suggest";

const names = ["حافظ شیرازی", "سعدی شیرازی", "دیوان حافظ", "رباعیات خیام", "سمرقند و بخارا"];
const d = (a: string, b: string) => distance([...a], [...b]);

describe("the search suggestion «شاید منظورت … بود؟»", () => {
  test("the distance counts inserted, removed and changed letters", () => {
    expect(d("حافظ", "حافظ")).toBe(0);
    expect(d("حافض", "حافظ")).toBe(1);
    expect(d("حاظ", "حافظ")).toBe(1);
    expect(d("", "حافظ")).toBe(4);
    expect(d("کتاب", "حافظ")).toBe(4);
  });

  test("a slip of one or two letters finds the name", () => {
    expect(closestName("حافض", names)).toBe("حافظ شیرازی");
    expect(closestName("رباعیات خیان", names)).toBe("رباعیات خیام");
    expect(closestName("خیان", names)).toBe("رباعیات خیام");
    expect(closestName("سمرقندو بخارا", names)).toBe("سمرقند و بخارا");
  });

  test("a name typed up to a slip is found by its start", () => {
    expect(closestName("سعدا شیر", names)).toBe("سعدی شیرازی");
  });

  test("spelling variants of the letters count as the same letter", () => {
    expect(closestName("حَافِظ", ["دیوان حافظ"])).toBe("دیوان حافظ");
    expect(closestName("ديوان حافض", ["دیوان حافظ"])).toBe("دیوان حافظ");
  });

  test("nothing is suggested when nothing is near", () => {
    expect(closestName("شاملو", names)).toBeUndefined();
    expect(closestName("زززز", names)).toBeUndefined();
    expect(closestName("", names)).toBeUndefined();
    expect(closestName("ab", names)).toBeUndefined();
    expect(closestName("حافظ", [])).toBeUndefined();
  });

  test("a short query allows one edit and a longer one two", () => {
    expect(closestName("خیا", ["خیام"])).toBe("خیام");
    expect(closestName("خزف", ["خیام"])).toBeUndefined();
    expect(closestName("گلستون", ["گلستان"])).toBe("گلستان");
    expect(closestName("گلستوون", ["گلستان"])).toBe("گلستان");
    expect(closestName("گلسطوون", ["گلستان"])).toBeUndefined();
  });

  test("the closest of several wins, and the first of equals", () => {
    expect(closestName("حافظا", ["حافقی", "حافظ"])).toBe("حافظ");
    expect(closestName("خیامم", ["خیام", "خیامی"])).toBe("خیام");
    expect(closestName("حافس", ["حافظ", "حافص"])).toBe("حافظ");
  });
});
