import { createRequire } from "node:module";
import { beforeEach, describe, expect, it } from "vitest";

type Cache = { get(k: string): Promise<{ value: unknown } | null>; set(k: string, v: unknown, ctx?: { tags?: string[] }): Promise<void>; revalidateTag(t: string | string[]): Promise<void> };
const BoundedCache = createRequire(import.meta.url)("../cache-handler.cjs") as (new () => Cache) & { MAX: number; entries: Map<string, unknown> };

describe("the bounded cache handler", () => {
  let cache: Cache;
  beforeEach(() => {
    BoundedCache.entries.clear();
    cache = new BoundedCache();
  });

  it("gives back what was set, and null for what was not", async () => {
    await cache.set("a", { html: "x" }, { tags: ["t"] });
    expect((await cache.get("a"))?.value).toEqual({ html: "x" });
    expect(await cache.get("b")).toBeNull();
  });

  it("drops the least recently used entry past the limit, and a get counts as use", async () => {
    for (let i = 0; i < BoundedCache.MAX; i++) await cache.set(`k${i}`, i);
    await cache.get("k0");
    await cache.set("new", 1);
    expect(BoundedCache.entries.size).toBe(BoundedCache.MAX);
    expect(await cache.get("k1")).toBeNull();
    expect(await cache.get("k0")).not.toBeNull();
    expect(await cache.get("new")).not.toBeNull();
  });

  it("drops the entries that carry a revalidated tag", async () => {
    await cache.set("a", 1, { tags: ["x"] });
    await cache.set("b", 2, { tags: ["y"] });
    await cache.set("c", 3);
    await cache.revalidateTag(["x"]);
    expect(await cache.get("a")).toBeNull();
    await cache.revalidateTag("y");
    expect(await cache.get("b")).toBeNull();
    expect(await cache.get("c")).not.toBeNull();
  });
});
