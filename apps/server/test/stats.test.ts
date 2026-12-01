import { beforeEach, describe, expect, it } from "vitest";
import { makeHarness, type Harness } from "./helpers.js";

const VISITOR = "3f1c2b4e-5a6d-4e8f-9a0b-1c2d3e4f5a6b";
const IOS_SITE = "6e4abef3-a889-48c2-b175-9fd0a420b3ef";
const WEBAPP_SITE = "9208fe48-e1e0-4eea-9b99-53dd31feafed";
const batch = (over: Record<string, unknown> = {}) => ({
  app: "ios",
  version: "2.0.1",
  system: "18.1",
  device: "phone",
  lang: "fa",
  visitor: VISITOR,
  items: [{ view: "reader" }, { view: "/hafez/ghazal/sh3" }, { event: "game-finished", kind: "jigsaw" }, { event: "sign-in" }],
  ...over,
});

let h: Harness;
const post = (json: unknown, headers: Record<string, string> = {}) => h.request("/v1/stats", { method: "POST", json, headers });
/** What reached Umami: the headers and the events of the one batch call. */
const sent = () => {
  const [url, init] = h.fetchMock.mock.calls[0]!;
  return { url: String(url), headers: init!.headers as Record<string, string>, events: (JSON.parse(String(init!.body)) as { type: string; payload: Record<string, unknown> }[]).map((e) => e.payload) };
};

beforeEach(async () => {
  h = await makeHarness();
  h.fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
});

describe("POST /v1/stats", () => {
  it("passes one Umami event for each item, with the derived values only", async () => {
    const res = await post(batch());
    expect(res.status).toBe(204);
    const { url, events } = sent();
    expect(url).toBe("http://umami.test:8080/api/batch");
    const base = { website: IOS_SITE, hostname: "ios.yebeyt.com", screen: "390x844", language: "fa", id: VISITOR, tag: "2.0.1" };
    expect(events).toEqual([
      { ...base, url: "/reader" },
      { ...base, url: "/hafez/ghazal/sh3" },
      { ...base, url: "/", name: "game-finished", data: { kind: "jigsaw" } },
      { ...base, url: "/", name: "sign-in" },
    ]);
    for (const e of events) expect(Object.keys(e).every((k) => ["website", "hostname", "url", "screen", "language", "id", "tag", "name", "data"].includes(k))).toBe(true);
  });

  it("uses the web app's website and a bucket for each device class", async () => {
    await post(batch({ app: "web", device: "desktop", system: "0", items: [{ view: "home" }] }));
    expect(sent().events[0]).toMatchObject({ website: WEBAPP_SITE, hostname: "app.yebeyt.com", screen: "1440x900" });
  });

  it("sends Umami only a content type and a user agent made from the app, device and system, whatever the request carries", async () => {
    await post(batch(), {
      "user-agent": "Secret/9.9 (iPhone of Sara)",
      "x-forwarded-for": "203.0.113.9",
      "x-real-ip": "203.0.113.9",
      forwarded: "for=203.0.113.9",
      cookie: "yb_access=abc",
      authorization: "Bearer not-even-checked",
      referer: "https://app.yebeyt.com/u/sara",
    });
    const { headers } = sent();
    expect(Object.keys(headers).sort()).toEqual(["content-type", "user-agent"]);
    expect(headers["user-agent"]).toBe("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148");
    expect(JSON.stringify(sent().events)).not.toMatch(/203\.0\.113|Sara|secret/i);
    await post(batch({ device: "tablet" }));
    expect(new Headers(h.fetchMock.mock.calls[1]![1]!.headers).get("user-agent")).toContain("iPad; CPU OS 18_1");
  });

  it("handles a valid session token exactly like none, with no lookup of the person", async () => {
    const me = await h.signUp("sara");
    const queries = h.logs.length;
    const res = await h.request("/v1/stats", { method: "POST", json: batch(), token: me.token });
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(JSON.stringify(sent())).not.toContain(me.id);
    expect(h.logs.slice(queries).join()).not.toContain("sara");
    // Even a token that is not valid is not looked at.
    expect((await post(batch(), { authorization: "Bearer nonsense" })).status).toBe(204);
  });

  it("is 204 and sends nothing without the address or the app's website id", async () => {
    h.deps.config.umamiUrl = "";
    expect((await post(batch())).status).toBe(204);
    h.deps.config.umamiUrl = "http://umami.test:8080";
    h.deps.config.umamiIosWebsiteId = "";
    expect((await post(batch())).status).toBe(204);
    expect(h.fetchMock).not.toHaveBeenCalled();
  });

  it("is 204 when Umami is down", async () => {
    h.fetchMock.mockRejectedValue(new Error("down"));
    expect((await post(batch())).status).toBe(204);
  });

  it("answers 429 over 60 calls a minute from one address (X-Real-IP, not x-forwarded-for), and counts a new minute afresh", async () => {
    const headers = { "x-real-ip": "198.51.100.7", "x-forwarded-for": "10.0.0.1, 198.51.100.7" };
    for (let i = 0; i < 60; i++) expect((await post(batch(), headers)).status).toBe(204);
    expect((await post(batch(), headers)).status).toBe(429);
    expect((await post(batch(), { "x-real-ip": "198.51.100.8", "x-forwarded-for": "10.0.0.1, 198.51.100.7" })).status).toBe(204);
    h.clock.time = new Date(h.clock.time.getTime() + 61_000);
    expect((await post(batch(), headers)).status).toBe(204);
    expect(h.logs.join("\n")).not.toContain("198.51.100");
  });

  it("gives the web app, which reaches the server from its door's one address, a far larger budget, and keeps the apps' budgets apart", async () => {
    const headers = { "x-real-ip": "198.51.100.9" };
    const web = batch({ app: "web", device: "desktop", system: "0", items: [{ view: "home" }] });
    for (let i = 0; i < 61; i++) expect((await post(web, headers)).status).toBe(204);
    expect((await post(batch(), headers)).status).toBe(204);
    for (let i = 61; i < 3000; i++) expect((await post(web, headers)).status).toBe(204);
    expect((await post(web, headers)).status).toBe(429);
  });

  describe("refuses", () => {
    const refused = async (body: unknown) => {
      const res = await post(body);
      expect(res.status).toBe(400);
      expect(h.fetchMock).not.toHaveBeenCalled();
    };

    it("unknown keys anywhere", async () => {
      await refused(batch({ username: "sara" }));
      await refused(batch({ items: [{ view: "reader", extra: 1 }] }));
      await refused(batch({ items: [{ event: "sign-in", kind: "jigsaw" }] }));
      await refused(batch({ items: [{ view: "reader", event: "sign-in" }] }));
    });

    it("a view that could be a name, a code or text", async () => {
      for (const view of ["/u/sara", "/i/sara", "/c/7KQ2", "/messages/sara", "sara.ghazal", "Sara", "سارا", "reader?q=x", "/hafez/ghazal/sh3?c=1", "a".repeat(33), "/a/b/c/d/e/f", `/${"a".repeat(80)}`, "", "/"]) {
        await refused(batch({ items: [{ view }] }));
      }
    });

    it("text in kind, an unknown event or kind, and a game without its kind", async () => {
      await refused(batch({ items: [{ event: "game-finished", kind: "سلام" }] }));
      await refused(batch({ items: [{ event: "game-finished", kind: "chess" }] }));
      await refused(batch({ items: [{ event: "game-finished" }] }));
      await refused(batch({ items: [{ event: "typed-something" }] }));
    });

    it("bad header fields", async () => {
      await refused(batch({ app: "android" }));
      await refused(batch({ version: "2.0.1-beta" }));
      await refused(batch({ system: "iOS 18" }));
      await refused(batch({ device: "watch" }));
      await refused(batch({ lang: "fa-IR-extra-long" }));
      await refused(batch({ visitor: "sara" }));
      await refused(batch({ visitor: "3f1c2b4e-5a6d-1e8f-9a0b-1c2d3e4f5a6b" }));
    });

    it("no items, more than 50 items, and a body over 16 KB", async () => {
      await refused(batch({ items: [] }));
      await refused(batch({ items: Array.from({ length: 51 }, () => ({ view: "reader" })) }));
      const big = await post(batch({ items: Array.from({ length: 50 }, () => ({ view: "x".repeat(60), pad: "y".repeat(400) })) }));
      expect(big.status).toBe(413);
      expect((await post(batch({ items: Array.from({ length: 50 }, () => ({ view: "reader" })) }))).status).toBe(204);
    });
  });
});
