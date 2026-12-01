import { GAME_KINDS, isStatsScreen, STATS_EVENTS } from "@yebeyt/stats";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStatsDoor } from "../lib/stats/door";
import { screenNames } from "../lib/feedback/screens";
import { dayOf, enabledKey, flushMs, queueLimit, StatsQueue, visitorKey, type StatsEnvironment } from "../lib/stats/queue";
import { screenSlugs, viewAt } from "../lib/stats/screens";
import { memoryStorage } from "./storage";

afterEach(() => vi.unstubAllGlobals());

function setup(over: Partial<StatsEnvironment> = {}) {
  const posted: Record<string, unknown>[] = [];
  const timers: (() => void)[] = [];
  const clock = { date: new Date(2026, 11, 1, 10) };
  let n = 0;
  const env: StatsEnvironment = {
    active: () => true,
    storage: memoryStorage(),
    now: () => clock.date,
    makeId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
    device: () => "phone",
    language: () => "fa",
    post: async (body) => void posted.push(JSON.parse(body)),
    schedule: (run) => {
      timers.push(run);
      return () => void timers.splice(timers.indexOf(run), 1);
    },
    ...over,
  };
  return { queue: new StatsQueue(env), env, posted, timers, clock };
}

describe("the screens' names", () => {
  it("has a name that the server takes for every screen of the feedback log, and no two alike", () => {
    expect(Object.keys(screenSlugs).sort()).toEqual([...screenNames].sort());
    const names = Object.values(screenSlugs);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(isStatsScreen(name), name).toBe(true);
  });

  it("maps a person, a chat, a challenge and a search to their plain names, never the name, code or text", () => {
    expect(viewAt("/u/sara")).toBe("person");
    expect(viewAt("/messages/sara.ghazal")).toBe("chat");
    expect(viewAt("/messages/sara.ghazal/divan")).toBe("shared-divan");
    expect(viewAt("/c/7KQ2")).toBe("challenge");
    expect(viewAt("/explore/search")).toBe("search");
    expect(viewAt("/games/mosh/abc-123")).toBe("mosh");
    expect(viewAt("/games/jigsaw")).toBe("jigsaw");
    expect(viewAt("/")).toBe("home");
  });

  it("gives the reader's poem path when it is a plain Ganjoor path, else just «reader»", () => {
    expect(viewAt("/poem/hafez/ghazal/sh3")).toBe("/hafez/ghazal/sh3");
    expect(viewAt("/poem/hafez/ghazal/sh3/")).toBe("/hafez/ghazal/sh3");
    expect(viewAt("/poem/%D8%AD%D8%A7%D9%81%D8%B8/x")).toBe("reader");
    expect(viewAt("/poem/u/sara")).toBe("reader");
  });
});

describe("the queue", () => {
  it("sends the wire format: only the allowed keys, with a visitor that is a v4 UUID, never a name or text", async () => {
    const { queue, posted, timers } = setup();
    queue.add({ view: "home" });
    queue.add({ view: "/hafez/ghazal/sh3" });
    queue.add({ event: "game-finished", kind: "jigsaw" });
    queue.add({ event: "sign-in" });
    expect(timers).toHaveLength(1);
    queue.flush();
    await Promise.resolve();
    expect(posted).toHaveLength(1);
    const body = posted[0]!;
    expect(Object.keys(body).sort()).toEqual(["app", "device", "items", "lang", "system", "version", "visitor"]);
    expect(body).toMatchObject({ app: "web", version: "1.0", system: "0", device: "phone", lang: "fa" });
    expect(body.visitor).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(body.items).toEqual([{ view: "home" }, { view: "/hafez/ghazal/sh3" }, { event: "game-finished", kind: "jigsaw" }, { event: "sign-in" }]);
    expect(queue.pending).toEqual([]);
  });

  it("only knows the server's events and game kinds", () => {
    expect([...STATS_EVENTS].sort()).toEqual(["challenge-shared", "couplet-kept", "fal-done", "fal-pair-done", "invite-shared", "message-sent", "onboarding-done", "sign-in"]);
    expect([...GAME_KINDS]).toHaveLength(9);
  });

  it("sends after 30 seconds on its own timer, and is empty after", async () => {
    const { queue, posted, timers } = setup();
    expect(flushMs).toBe(30_000);
    queue.add({ view: "home" });
    timers[0]!();
    await Promise.resolve();
    expect(posted).toHaveLength(1);
    expect(timers).toHaveLength(0);
  });

  it("holds at most 50 items and drops the oldest", () => {
    const { queue } = setup();
    for (let i = 0; i < 70; i++) queue.add({ view: i % 2 ? "home" : "games" });
    expect(queue.pending).toHaveLength(queueLimit);
  });

  it("skips a screen that is the same as the last one", () => {
    const { queue } = setup();
    queue.add({ view: "home" });
    queue.add({ view: "home" });
    queue.add({ event: "sign-in" });
    queue.add({ view: "home" });
    expect(queue.pending).toHaveLength(3);
  });

  it("off sends nothing, empties the queue and keeps nothing waiting; on again counts afresh", async () => {
    const { queue, posted, timers, env } = setup();
    queue.add({ view: "home" });
    queue.setEnabled(false);
    expect(queue.pending).toEqual([]);
    expect(timers).toHaveLength(0);
    expect(env.storage.getItem(enabledKey)).toBe("false");
    queue.add({ view: "games" });
    queue.flush();
    await Promise.resolve();
    expect(posted).toEqual([]);
    expect(queue.enabled).toBe(false);
    queue.setEnabled(true);
    queue.add({ view: "games" });
    expect(queue.pending).toHaveLength(1);
  });

  it("counts by default, with no switch kept", () => {
    expect(setup().queue.enabled).toBe(true);
  });

  it("makes a new visitor id when the day changes, and keeps one within a day", async () => {
    const { queue, posted, clock, env } = setup();
    const visitor = async (item: Parameters<StatsQueue["add"]>[0]) => {
      queue.add(item);
      queue.flush();
      await Promise.resolve();
      return posted.at(-1)!.visitor;
    };
    const first = await visitor({ view: "home" });
    clock.date = new Date(2026, 11, 1, 23, 59);
    expect(await visitor({ view: "games" })).toBe(first);
    clock.date = new Date(2026, 11, 2, 0, 1);
    const next = await visitor({ view: "me" });
    expect(next).not.toBe(first);
    expect(JSON.parse(env.storage.getItem(visitorKey)!)).toEqual({ day: dayOf(clock.date), id: next });
  });

  it("counts nothing where it is not active, and a failing post is dropped without a retry", async () => {
    const off = setup({ active: () => false });
    off.queue.add({ view: "home" });
    expect(off.queue.pending).toEqual([]);
    const post = vi.fn().mockRejectedValue(new Error("offline"));
    const failing = setup({ post });
    failing.queue.add({ view: "home" });
    failing.queue.flush();
    await Promise.resolve();
    expect(post).toHaveBeenCalledTimes(1);
    expect(failing.queue.pending).toEqual([]);
    expect(failing.timers).toHaveLength(0);
  });
});

describe("the gate of the real counter", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllEnvs());

  async function counter(host: string, env: "production" | "development", devPages = "") {
    vi.stubEnv("NODE_ENV", env);
    vi.stubEnv("NEXT_PUBLIC_DEV_PAGES", devPages);
    vi.stubGlobal("location", { hostname: host });
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    localStorage.clear();
    sessionStorage.clear();
    const { statsQueue, trackEvent, trackView } = await import("../lib/stats");
    return { statsQueue, trackEvent, trackView, fetchMock };
  }

  it("counts on app.yebeyt.com in a production build, through the door, with no credentials", async () => {
    const { statsQueue, trackEvent, trackView, fetchMock } = await counter("app.yebeyt.com", "production");
    trackView("/u/sara");
    trackEvent("sign-in");
    statsQueue().flush();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/v1/stats");
    expect(init).toMatchObject({ method: "POST", credentials: "omit", keepalive: true, headers: { "content-type": "application/json" } });
    expect(JSON.parse(init.body).items).toEqual([{ view: "person" }, { event: "sign-in" }]);
    expect(init.body).not.toContain("sara");
  });

  it("counts nothing on localhost, nor on another host, nor in a development build", async () => {
    for (const [host, env] of [["localhost", "production"], ["yebeyt.com", "production"], ["app.yebeyt.com", "development"]] as const) {
      const { statsQueue, trackEvent, trackView, fetchMock } = await counter(host, env);
      trackView("/");
      trackEvent("sign-in");
      statsQueue().flush();
      expect(fetchMock, `${host} ${env}`).not.toHaveBeenCalled();
      vi.resetModules();
    }
  });

  it("counts nothing in an end-to-end build (the debug pages are on) unless a test says so", async () => {
    const quiet = await counter("localhost", "production", "1");
    quiet.trackView("/");
    quiet.statsQueue().flush();
    expect(quiet.fetchMock).not.toHaveBeenCalled();
    vi.resetModules();
    const forced = await counter("localhost", "production", "1");
    sessionStorage.setItem("beytStats", "1");
    forced.trackView("/");
    forced.statsQueue().flush();
    expect(forced.fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not take the debug hook in a real production build", async () => {
    const { statsQueue, trackView, fetchMock } = await counter("localhost", "production");
    sessionStorage.setItem("beytStats", "1");
    trackView("/");
    statsQueue().flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("the door", () => {
  const visitor = "3f1c2b4e-5a6d-4e8f-9a0b-1c2d3e4f5a6b";
  const batch = { app: "web", version: "1.0", system: "0", device: "desktop", lang: "fa", visitor, items: [{ view: "games" }, { event: "game-finished", kind: "jigsaw" }] };
  const post = (headers: Record<string, string> = {}, body: unknown = batch) =>
    new Request("https://app.yebeyt.com/api/v1/stats", {
      method: "POST",
      headers: { host: "app.yebeyt.com", "sec-fetch-site": "same-origin", "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  /** A fake Umami that remembers what reaches it. */
  function door(options: { url?: string; site?: string; limit?: number; down?: boolean } = {}) {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
      if (options.down) throw new Error("down");
      return new Response(null, { status: 200 });
    });
    const handle = createStatsDoor({ umamiUrl: () => options.url ?? "http://umami.test:8080", websiteId: () => options.site ?? "web-site", fetch: fetchMock as unknown as typeof fetch, ...(options.limit ? { limit: options.limit } : {}) });
    return { handle, fetchMock };
  }

  it("hands the checked batch to Umami with only a content type and a made user agent, and no session or client header", async () => {
    const { handle, fetchMock } = door();
    const response = await handle(
      post({ cookie: "yb_access=a; yb_refresh=r", authorization: "Bearer x", "x-forwarded-for": "203.0.113.9", "x-real-ip": "203.0.113.9", "user-agent": "Secret/1.0", referer: "https://app.yebeyt.com/u/sara", origin: "https://app.yebeyt.com" }),
    );
    expect(response.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://umami.test:8080/api/batch");
    expect(Object.keys(init!.headers as object).sort()).toEqual(["content-type", "user-agent"]);
    expect((init!.headers as Record<string, string>)["user-agent"]).toContain("X11; Linux x86_64");
    const base = { website: "web-site", hostname: "app.yebeyt.com", screen: "1440x900", language: "fa", id: visitor, tag: "1.0" };
    expect(JSON.parse(String(init!.body))).toEqual([
      { type: "event", payload: { ...base, url: "/games" } },
      { type: "event", payload: { ...base, url: "/", name: "game-finished", data: { kind: "jigsaw" } } },
    ]);
    expect(String(init!.body)).not.toMatch(/203\.0\.113|Secret|sara/);
  });

  it("is 204 and sends nothing when Umami or the website id is not set, and 204 when Umami is down", async () => {
    for (const options of [{ url: "" }, { site: "" }]) {
      const { handle, fetchMock } = door(options);
      expect((await handle(post())).status).toBe(204);
      expect(fetchMock).not.toHaveBeenCalled();
    }
    expect((await door({ down: true }).handle(post())).status).toBe(204);
  });

  it("is for the page's own origin only", async () => {
    const { handle, fetchMock } = door();
    expect((await handle(post({ "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a body that is not the web app's batch, with nothing sent", async () => {
    const { handle, fetchMock } = door();
    expect((await handle(post({}, { ...batch, app: "ios" }))).status).toBe(400);
    expect((await handle(post({}, { ...batch, extra: 1 }))).status).toBe(400);
    expect((await handle(post({}, { ...batch, items: [{ view: "/u/sara" }] }))).status).toBe(400);
    expect((await handle(post({}, "not json"))).status).toBe(400);
    expect((await handle(post({ "content-type": "text/plain" }))).status).toBe(415);
    expect((await handle(post({}, { ...batch, items: [{ view: "home" }], pad: "x".repeat(17 * 1024) }))).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers 429 without asking Umami after 30 calls a minute from one browser, whatever others do, and starts afresh the next minute", async () => {
    vi.useFakeTimers();
    try {
      const { handle, fetchMock } = door();
      const from = (address: string) => handle(post({ "x-real-ip": address }));
      for (let i = 0; i < 30; i++) expect((await from("198.51.100.1")).status).toBe(204);
      expect((await from("198.51.100.1")).status).toBe(429);
      expect(fetchMock).toHaveBeenCalledTimes(30);
      expect((await from("198.51.100.2")).status).toBe(204);
      vi.advanceTimersByTime(61_000);
      expect((await from("198.51.100.1")).status).toBe(204);
    } finally {
      vi.useRealTimers();
    }
  });
});
