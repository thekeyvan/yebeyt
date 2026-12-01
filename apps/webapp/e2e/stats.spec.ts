import { expect, test, type Page } from "@playwright/test";
import { createServer, type IncomingMessage, type Server } from "node:http";

// The usage counter (lib/stats): in this build (the debug pages are on, the host is localhost) it counts nothing, unless a test turns it on with sessionStorage.beytStats.
// The door's upstream is a fake server on port + 2 (playwright.config.ts) that remembers what reaches it.
const upstreamPort = Number(process.env.E2E_PORT) + 2;

type Received = { method: string; url: string; headers: IncomingMessage["headers"]; body: string };
const received: Received[] = [];
let fake: Server;

test.describe.configure({ mode: "serial" });

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "chromium-1280", "one project is enough: the fake server has one port");
});

test.beforeAll(async () => {
  fake = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      received.push({ method: request.method ?? "", url: request.url ?? "", headers: request.headers, body: Buffer.concat(chunks).toString() });
      // Any other path breaks the connection, as with no upstream at all, so tests running beside this one see what they saw before.
      if (request.url === "/v1/stats") response.writeHead(204).end();
      else request.socket.destroy();
    });
  });
  await new Promise<void>((resolve) => fake.listen(upstreamPort, "127.0.0.1", resolve));
});

test.afterAll(() => new Promise<void>((resolve) => (fake ? fake.close(() => resolve()) : resolve())));

test.beforeEach(() => void (received.length = 0));

/** The page is hidden or left: the counter sends what waits. */
const leave = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
const stats = () => received.filter((call) => call.url === "/v1/stats");

test("in this build no page asks for /api/v1/stats", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => request.url().includes("/api/v1/stats") && asked.push(request.url()));
  for (const path of ["/", "/games", "/explore", "/me", "/me/privacy", "/fal"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await leave(page);
  }
  expect(asked).toEqual([]);
  expect(stats()).toEqual([]);
});

test("with the gate forced on, the door passes the trimmed body on with no cookie, session or client header", async ({ page, context }) => {
  await context.addCookies([
    { name: "yb_access", value: "a.b.c", url: "http://localhost" },
    { name: "yb_refresh", value: "refresh", url: "http://localhost" },
  ]);
  await page.addInitScript(() => sessionStorage.setItem("beytStats", "1"));
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "203.0.113.9", "x-real-ip": "203.0.113.9", authorization: "Bearer sneaky" });
  await page.goto("/games");
  await page.waitForLoadState("networkidle");
  await leave(page);
  await expect.poll(() => stats().length).toBe(1);
  const [call] = stats();
  expect(call!.method).toBe("POST");
  const body = JSON.parse(call!.body);
  expect(Object.keys(body).sort()).toEqual(["app", "device", "items", "lang", "system", "version", "visitor"]);
  expect(body).toMatchObject({ app: "web", device: "desktop", lang: "fa", items: [{ view: "games" }] });
  expect(body.visitor).toMatch(/^[0-9a-f-]{36}$/);
  for (const name of ["cookie", "authorization", "x-forwarded-for", "x-real-ip", "forwarded", "referer", "origin"]) expect(call!.headers, name).not.toHaveProperty(name);
  expect(call!.headers["content-type"]).toBe("application/json");
  // The visitor is kept in this browser for the day, and the page keeps nothing else.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("stats.visitor")!).id)).toBe(body.visitor);
});

test("a person's page and a challenge are counted by their plain names, never the name", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beytStats", "1"));
  await page.goto("/u/sara");
  await page.waitForLoadState("networkidle");
  await page.goto("/c/7KQ2");
  await page.waitForLoadState("networkidle");
  // Each page load sends its own batch (the first when it was left, the second when the page is hidden: asked again until the page has counted itself).
  const views = async () => {
    await leave(page);
    return stats().flatMap((call) => JSON.parse(call.body).items.map((item: { view: string }) => item.view));
  };
  await expect.poll(views).toEqual(expect.arrayContaining(["person", "challenge"]));
  expect(stats().map((call) => call.body).join()).not.toMatch(/sara|7KQ2/);
});

test("the switch «آمار استفاده» in /me/privacy stops it, for a guest too", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beytStats", "1"));
  await page.goto("/me/privacy");
  const row = page.getByTestId("privacy-stats");
  await expect(row).toHaveAttribute("aria-checked", "true");
  await expect(row).toContainText("بدون اسم، متن یا هر چیزی که تو رو بشناسونه");
  await row.click();
  await expect(row).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => localStorage.getItem("stats.enabled"))).toBe("false");
  await page.goto("/games");
  await page.waitForLoadState("networkidle");
  await leave(page);
  await page.waitForTimeout(500);
  expect(stats()).toEqual([]);
  // Nothing about the switch went to the server's privacy settings.
  expect(received.filter((call) => call.url.includes("/v1/me/privacy"))).toEqual([]);
});
