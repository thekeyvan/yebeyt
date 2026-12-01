import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/stats/api/send/route";
import { GET } from "../app/api/stats/script.js/route";
import { Analytics } from "../components/site/Analytics";
import { ybStatsBeforeSend } from "../lib/stats/beforeSend";
import { track } from "../lib/stats/track";

const ID = "11111111-2222-3333-4444-555555555555";
const UMAMI = "http://umami.railway.internal:8080";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the Analytics tag", () => {
  it("renders nothing without the website id", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", "");
    expect(renderToStaticMarkup(<Analytics />)).toBe("");
  });

  it("renders nothing outside a production build", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", ID);
    expect(renderToStaticMarkup(<Analytics />)).toBe("");
  });

  it("is the tracker through our own address, with the hook, in a production build with an id", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", ID);
    const markup = renderToStaticMarkup(<Analytics />);
    expect(markup).toContain('src="/api/stats/script.js"');
    for (const attribute of [`data-website-id="${ID}"`, 'data-host-url="/api/stats"', 'data-domains="yebeyt.com"', 'data-do-not-track="true"', 'data-exclude-search="true"', 'data-exclude-hash="true"', 'data-before-send="ybStatsBeforeSend"']) {
      expect(markup).toContain(attribute);
    }
    expect(markup).not.toMatch(/data-(performance|errors)/);
    expect(markup).toContain("window.ybStatsBeforeSend=function");
  });

  it("inlines a hook that works on its own", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", ID);
    vi.stubGlobal("location", new URL("https://yebeyt.com/i/sara"));
    const source = /<script>(.*?)<\/script>/s.exec(renderToStaticMarkup(<Analytics />))![1]!.replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
    const scope: { ybStatsBeforeSend?: typeof ybStatsBeforeSend } = {};
    new Function("window", source)(scope);
    expect(scope.ybStatsBeforeSend!("event", { url: "https://yebeyt.com/i/sara", title: "x" })).toEqual({ url: "https://yebeyt.com/i/*" });
  });
});

describe("the before-send hook", () => {
  beforeEach(() => vi.stubGlobal("location", new URL("https://yebeyt.com/")));
  const send = (payload: Record<string, unknown>) => ybStatsBeforeSend("event", payload);

  it("turns the link pages into patterns, in both languages, in the url and the referrer", () => {
    expect(send({ url: "https://yebeyt.com/i/sara" }).url).toBe("https://yebeyt.com/i/*");
    expect(send({ url: "https://yebeyt.com/c/7KQ2/" }).url).toBe("https://yebeyt.com/c/*");
    expect(send({ url: "https://yebeyt.com/g/ab12" }).url).toBe("https://yebeyt.com/g/*");
    expect(send({ url: "https://yebeyt.com/en/i/sara" }).url).toBe("https://yebeyt.com/en/i/*");
    expect(send({ url: "/c/7KQ2" }).url).toBe("/c/*");
    expect(send({ referrer: "/i/sara" }).referrer).toBe("/i/*");
    expect(send({ referrer: "https://yebeyt.com/g/ab12" }).referrer).toBe("https://yebeyt.com/g/*");
  });

  it("cuts an outside referrer down to its origin", () => {
    expect(send({ referrer: "https://www.google.com/search?q=hafez+sara#x" }).referrer).toBe("https://www.google.com");
    expect(send({ referrer: "https://example.com/i/sara" }).referrer).toBe("https://example.com");
  });

  it("drops the title and leaves other pages and fields untouched", () => {
    const result = send({ website: ID, name: "store", title: "غزل ۳ · حافظ", url: "https://yebeyt.com/hafez/ghazal/sh3", referrer: "", language: "fa-IR" });
    expect(result).toEqual({ website: ID, name: "store", url: "https://yebeyt.com/hafez/ghazal/sh3", referrer: "", language: "fa-IR" });
    expect(send({ url: "https://yebeyt.com/i" }).url).toBe("https://yebeyt.com/i");
  });

  it("turns a path at any depth under a link page into its pattern", () => {
    expect(send({ url: "https://yebeyt.com/i/sara/extra" }).url).toBe("https://yebeyt.com/i/*");
    expect(send({ url: "https://yebeyt.com/en/g/ab12/x/y" }).url).toBe("https://yebeyt.com/en/g/*");
    expect(send({ referrer: "/c/7KQ2/z" }).referrer).toBe("/c/*");
  });

  it("keeps only the fields Umami needs", () => {
    const result = send({ website: ID, hostname: "yebeyt.com", url: "/", referrer: "", screen: "1280x720", language: "fa-IR", name: "store", title: "t", data: { a: 1 }, tag: "x", id: "u", salt: "s", extra: 1 });
    expect(result).toEqual({ website: ID, hostname: "yebeyt.com", url: "/", referrer: "", screen: "1280x720", language: "fa-IR", name: "store" });
  });
});

describe("track", () => {
  it("does nothing without the tracker, and sends the name only with it", () => {
    const umami = { track: vi.fn() };
    vi.stubGlobal("window", {});
    expect(() => track("fal-done")).not.toThrow();
    vi.stubGlobal("window", { umami });
    track("fal-share");
    expect(umami.track).toHaveBeenCalledExactlyOnceWith("fal-share");
  });
});

describe("the tracker script route", () => {
  it("is 404 without the address or the website id", async () => {
    vi.stubEnv("UMAMI_URL", "");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", ID);
    expect((await GET()).status).toBe(404);
    vi.stubEnv("UMAMI_URL", UMAMI);
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", "");
    expect((await GET()).status).toBe(404);
  });

  it("serves Umami's script for a day, and is 502 when Umami cannot be reached", async () => {
    vi.stubEnv("UMAMI_URL", UMAMI);
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", ID);
    const fetchMock = vi.fn().mockResolvedValue(new Response("!function(){}()"));
    vi.stubGlobal("fetch", fetchMock);
    const response = await GET();
    expect(fetchMock.mock.calls[0]![0]).toBe(`${UMAMI}/script.js`);
    expect(response.headers.get("content-type")).toContain("application/javascript");
    expect(response.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(await response.text()).toBe("!function(){}()");
    fetchMock.mockRejectedValue(new Error("down"));
    expect((await GET()).status).toBe(502);
  });
});

describe("the send route", () => {
  const body = (website = ID) => JSON.stringify({ type: "event", payload: { website, url: "/", name: "store" } });
  const post = (init: { body?: string; headers?: Record<string, string> } = {}) =>
    POST(new Request("https://yebeyt.com/api/stats/api/send", { method: "POST", body: init.body ?? body(), headers: { "content-type": "application/json", ...init.headers } }));
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.stubEnv("UMAMI_URL", UMAMI);
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", ID);
    fetchMock = vi.fn().mockResolvedValue(new Response('{"cache":"abc"}', { status: 200, headers: { "content-type": "application/json", "x-umami-cache": "tok2" } }));
    vi.stubGlobal("fetch", fetchMock);
  });

  it("passes on only the content type, the user agent and the cache token", async () => {
    const response = await post({
      headers: {
        "user-agent": "Mozilla/5.0 test",
        "x-umami-cache": "tok1",
        "x-forwarded-for": "203.0.113.9",
        "x-real-ip": "203.0.113.9",
        forwarded: "for=203.0.113.9",
        cookie: "a=b",
        referer: "https://yebeyt.com/i/sara",
        "x-umami-website-id": ID,
      },
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${UMAMI}/api/send`);
    expect(Object.fromEntries(new Headers(init.headers))).toEqual({ "content-type": "application/json", "user-agent": "Mozilla/5.0 test", "x-umami-cache": "tok1" });
    expect(init.body).toBe(body());
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('{"cache":"abc"}');
    expect(response.headers.get("x-umami-cache")).toBe("tok2");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("refuses another website, a body over 8 KB, a cross-site call and a body that is not JSON", async () => {
    expect((await post({ body: body("other") })).status).toBe(400);
    expect((await post({ body: "nope" })).status).toBe(400);
    expect((await post({ body: JSON.stringify({ type: "event", payload: { website: ID, pad: "x".repeat(9000) } }) })).status).toBe(413);
    expect((await post({ headers: { "sec-fetch-site": "cross-site" } })).status).toBe(403);
    expect((await post({ headers: { "content-type": "text/plain" } })).status).toBe(415);
    expect((await post({ headers: { "sec-fetch-site": "same-origin" } })).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives up on a slow Umami within 1.5 s with a 204, so a counted link is not held", async () => {
    fetchMock.mockImplementation((_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => reject(new Error("timeout")))));
    const started = Date.now();
    expect((await post()).status).toBe(204);
    expect(Date.now() - started).toBeLessThan(2500);
  });

  it("is 404 when it is not set up, and 204 when Umami is down", async () => {
    fetchMock.mockRejectedValue(new Error("down"));
    expect((await post()).status).toBe(204);
    vi.stubEnv("UMAMI_URL", "");
    expect((await post()).status).toBe(404);
  });
});
