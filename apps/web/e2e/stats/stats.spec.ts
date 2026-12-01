import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const ID = "11111111-2222-3333-4444-555555555555";
const port = Number(process.env.E2E_PORT);
const UMAMI = `http://127.0.0.1:${port + 1}`;

type Received = { headers: Record<string, string>; body: { type: string; payload: Record<string, unknown> } };
const log = async (): Promise<Received[]> => (await fetch(`${UMAMI}/__log`)).json();
const named = async (name: string) => (await log()).filter((entry) => entry.body.payload.name === name);
const views = async () => (await log()).filter((entry) => !entry.body.payload.name);

/**
 * The page is opened as yebeyt.com (the tracker counts only that host) and answered by the local server (the fal always draws ghazal 255); the web app's pages are a stub, so a
 * link into it can be followed.
 */
async function asYebeyt(context: BrowserContext) {
  // Fetched and fulfilled, not continued with another address: the page's own Content-Security-Policy then still reads «self» as yebeyt.com.
  await context.route("http://yebeyt.com/**", async (route) => route.fulfill({ response: await route.fetch({ url: route.request().url().replace("http://yebeyt.com", `http://localhost:${port}`).replace(/\/api\/fal\/\d+$/, "/api/fal/255") }) }));
  await context.route("https://app.yebeyt.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>web app</title>" }));
}

const nothingKept = async (page: Page) => {
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, ""]);
  expect((await page.context().cookies()).length).toBe(0);
};

// What a browser behind a proxy would carry: none of it may reach Umami.
test.use({ extraHTTPHeaders: { "x-forwarded-for": "203.0.113.9", "x-real-ip": "203.0.113.9", forwarded: "for=203.0.113.9" } });

test.beforeEach(async ({ context }) => {
  await fetch(`${UMAMI}/__log`, { method: "DELETE" });
  await asYebeyt(context);
});

test("a page view arrives with the link page as a pattern, no title and no address", async ({ page }) => {
  await page.goto("http://yebeyt.com/i/sara");
  await expect.poll(async () => (await views()).length).toBe(1);
  const [view] = await views();
  expect(view!.body.type).toBe("event");
  expect(view!.body.payload).toMatchObject({ website: ID, url: "http://yebeyt.com/i/*", hostname: "yebeyt.com" });
  expect(view!.body.payload).not.toHaveProperty("title");
  // Only what Umami needs: nothing else of what the real tracker builds (title, tag, id, salt) goes on.
  expect(Object.keys(view!.body.payload).sort()).toEqual(["hostname", "language", "referrer", "screen", "url", "website"]);
  expect(view!.headers["user-agent"]).toMatch(/\S/);
  for (const name of ["x-forwarded-for", "x-real-ip", "forwarded", "cookie", "referer", "origin"]) expect(view!.headers, name).not.toHaveProperty(name);
  await nothingKept(page);
});

test("the pages of the English site and a poem arrive with their own paths", async ({ page }) => {
  await page.goto("http://yebeyt.com/en/privacy");
  await page.goto("http://yebeyt.com/hafez/ghazal/sh3");
  await expect.poll(async () => (await views()).map((entry) => entry.body.payload.url)).toEqual(["http://yebeyt.com/en/privacy", "http://yebeyt.com/hafez/ghazal/sh3"]);
  await nothingKept(page);
});

test("«روی وب بازی کن» sends its event, with no data, and the link still opens", async ({ page }) => {
  await page.goto("http://yebeyt.com/games");
  await page.waitForLoadState("networkidle");
  await Promise.all([page.waitForURL("https://app.yebeyt.com/games/daily"), page.locator(".s-gcard").first().click()]);
  const events = await named("web-play");
  expect(events).toHaveLength(1);
  expect(events[0]!.body.payload.data ?? {}).toEqual({});
});

test("a fal that opened and its shared card are counted once each, with no data", async ({ page }) => {
  await page.goto("http://yebeyt.com/fal");
  await page.waitForLoadState("networkidle");
  const ring = page.getByRole("button", { name: "۲ ثانیه نگه دار تا فالت باز شه" });
  await ring.scrollIntoViewIfNeeded();
  const box = (await ring.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2400);
  await page.mouse.up();
  await expect(page.getByRole("heading", { name: "فال تو" })).toBeVisible();
  await expect.poll(async () => (await named("fal-done")).length).toBe(1);
  await page.getByRole("button", { name: "کارتش رو بفرست" }).click();
  await expect.poll(async () => (await named("fal-share")).length).toBe(1);
  for (const name of ["fal-done", "fal-share"]) expect((await named(name))[0]!.body.payload.data ?? {}).toEqual({});
  await nothingKept(page);
});

test("Do Not Track counts nothing", async ({ browser }) => {
  const context = await browser.newContext({ extraHTTPHeaders: { dnt: "1" } });
  await asYebeyt(context);
  const page = await context.newPage();
  await page.addInitScript(() => Object.defineProperty(navigator, "doNotTrack", { value: "1" }));
  await page.goto("http://yebeyt.com/games");
  await page.waitForLoadState("networkidle");
  expect(await log()).toEqual([]);
  await context.close();
});
