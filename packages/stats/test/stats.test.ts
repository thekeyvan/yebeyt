import { describe, expect, it, vi } from "vitest";
import { isStatsScreen, pickUmamiPayload, sendToUmami, UMAMI_FIELDS } from "../src/index";

describe("pickUmamiPayload", () => {
  const payload = { website: "w", hostname: "h", url: "/", referrer: "", screen: "1x1", language: "fa", name: "n", title: "t", id: "i", data: { a: 1 }, tag: "1.0", salt: "s", ip: "1.2.3.4", userAgent: "x" };

  it("keeps only the listed fields by default", () => {
    expect(Object.keys(pickUmamiPayload(payload))).toEqual([...UMAMI_FIELDS]);
  });

  it("adds the id, data and tag only when the caller allows them", () => {
    expect(Object.keys(pickUmamiPayload(payload, { id: true, data: true, tag: true })).sort()).toEqual([...UMAMI_FIELDS, "id", "data", "tag"].sort());
    expect(pickUmamiPayload(payload, { id: true })).not.toHaveProperty("data");
  });
});

describe("sendToUmami", () => {
  it("posts the batch with a content type and the given user agent only", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    await sendToUmami("http://umami:8080/", [{ website: "w", url: "/a" }], "UA/1", fetchMock);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://umami:8080/api/batch");
    expect(init.headers).toEqual({ "content-type": "application/json", "user-agent": "UA/1" });
    expect(JSON.parse(init.body)).toEqual([{ type: "event", payload: { website: "w", url: "/a" } }]);
  });

  it("sends nothing without an address or items, and swallows a failure", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("down"));
    await sendToUmami("", [{}], "UA", fetchMock);
    await sendToUmami("http://u", [], "UA", fetchMock);
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(sendToUmami("http://u", [{}], "UA", fetchMock)).resolves.toBeUndefined();
  });

  it("gives up on a slow Umami", async () => {
    const fetchMock = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_ok, reject) => init.signal!.addEventListener("abort", () => reject(new Error("timeout")))));
    const started = Date.now();
    await sendToUmami("http://u", [{}], "UA", fetchMock as unknown as typeof fetch);
    expect(Date.now() - started).toBeLessThan(2500);
  });
});

describe("isStatsScreen", () => {
  it("takes screen names and poem paths", () => {
    for (const view of ["reader", "games-catalog", "/hafez/ghazal/sh3", "/saadi/golestan/ch1/sh2"]) expect(isStatsScreen(view), view).toBe(true);
  });

  it("refuses anything that can carry a name, a code or text", () => {
    for (const view of ["/u/sara", "/c/7KQ2", "/messages/sara", "sara.ghazal", "Sara", "سارا", "/hafez/ghazal/sh3?c=1", "/a/b/c/d/e/f", "", "/", "a".repeat(33), `/${"a".repeat(80)}`]) expect(isStatsScreen(view), view).toBe(false);
  });
});
