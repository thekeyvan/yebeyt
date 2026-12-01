import { expect, test } from "@playwright/test";

// The normal build has no website id: no tracker, no call to /api/stats, and the stats routes are not there.
for (const path of ["/", "/en", "/privacy", "/hafez/ghazal/sh3", "/fal", "/games"]) {
  test(`${path} counts nothing without a website id`, async ({ page }) => {
    const calls: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/stats")) calls.push(request.url());
    });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(calls).toEqual([]);
    await expect(page.locator("script[data-website-id]")).toHaveCount(0);
    expect(await page.evaluate(() => "umami" in window)).toBe(false);
  });
}

test("the stats routes answer 404 until they are set up", async ({ request }) => {
  expect((await request.get("/api/stats/script.js")).status()).toBe(404);
  expect((await request.post("/api/stats/api/send", { data: { type: "event", payload: { website: "x" } } })).status()).toBe(404);
});
