import { defineConfig, devices } from "@playwright/test";

// The visit counter, switched on: a build with a website id and a fake Umami (the real tracker, saved as e2e/fixtures/umami-script.js) that
// records what reaches it. Chromium and WebKit at one width. `pnpm e2e:stats`; E2E_PORT picks another port. It builds into the same .next as
// the normal run, so never run the two at once.
process.env.E2E_PORT ??= "4184";
const port = Number(process.env.E2E_PORT);
const umamiPort = port + 1;

export default defineConfig({
  testDir: "e2e/stats",
  workers: 1,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, locale: "fa-IR" },
  webServer: [
    { command: `node e2e/fixtures/umami.mjs ${umamiPort}`, url: `http://127.0.0.1:${umamiPort}/script.js`, reuseExistingServer: false },
    {
      command: `rm -rf .next/cache/fetch-cache && pnpm build && pnpm exec next start -p ${port}`,
      url: `http://localhost:${port}`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: { API_URL: "http://127.0.0.1:9", UMAMI_URL: `http://127.0.0.1:${umamiPort}`, NEXT_PUBLIC_UMAMI_WEBSITE_ID: "11111111-2222-3333-4444-555555555555" },
    },
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 800 } } },
  ],
});
