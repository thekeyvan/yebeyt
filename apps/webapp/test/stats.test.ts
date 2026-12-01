import { GAME_KINDS, isStatsScreen, STATS_EVENTS } from "@yebeyt/stats";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBff, type Call } from "../lib/api/bff";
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
  const stats = (headers: Record<string, string> = {}, init: RequestInit = {}) =>
    new Request("https://app.yebeyt.com/api/v1/stats", {
      method: "POST",
      headers: { host: "app.yebeyt.com", "sec-fetch-site": "same-origin", "content-type": "application/json", ...headers },
      body: JSON.stringify({ app: "web", items: [{ view: "home" }] }),
      ...init,
    });

  it("passes it on with no session and nothing of the page's request but the content type", async () => {
    const calls: Call[] = [];
    const bff = createBff(async (call) => {
      calls.push(call);
      return new Response(null, { status: 204 });
    });
    const response = await bff.proxy(
      stats({ cookie: "yb_access=a; yb_refresh=r", authorization: "Bearer x", "x-forwarded-for": "203.0.113.9", "user-agent": "Secret", "if-none-match": "tag", "x-beyt-play-stub": "1" }),
      ["v1", "stats"],
    );
    expect(response.status).toBe(204);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({ method: "POST", path: "/v1/stats", body: JSON.stringify({ app: "web", items: [{ view: "home" }] }) });
    expect(calls[0]!.credential).toBeUndefined();
    expect(calls[0]!.headers).toBeUndefined();
  });

  it("is for POST from the page's own origin only", async () => {
    const bff = createBff(async () => new Response(null, { status: 204 }));
    expect((await bff.proxy(stats({ "sec-fetch-site": "cross-site" }), ["v1", "stats"])).status).toBe(403);
    expect((await bff.proxy(new Request("https://app.yebeyt.com/api/v1/stats"), ["v1", "stats"])).status).toBe(404);
  });

  it("answers 429 without asking the server after 30 calls a minute from one browser, whatever others do, and starts afresh the next minute", async () => {
    vi.useFakeTimers();
    try {
      const calls: Call[] = [];
      const bff = createBff(async (call) => {
        calls.push(call);
        return new Response(null, { status: 204 });
      });
      const from = (address: string) => bff.proxy(stats({ "x-real-ip": address }), ["v1", "stats"]);
      for (let i = 0; i < 30; i++) expect((await from("198.51.100.1")).status).toBe(204);
      expect((await from("198.51.100.1")).status).toBe(429);
      expect(calls).toHaveLength(30);
      expect((await from("198.51.100.2")).status).toBe(204);
      expect(calls.every((call) => call.headers === undefined && !JSON.stringify(call).includes("198.51"))).toBe(true);
      vi.advanceTimersByTime(61_000);
      expect((await from("198.51.100.1")).status).toBe(204);
    } finally {
      vi.useRealTimers();
    }
  });
});
