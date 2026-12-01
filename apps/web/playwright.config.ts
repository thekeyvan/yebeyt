import { defineConfig, devices } from "@playwright/test";

// The tests run against the production build (`next build && next start`) on a fixed port; E2E_PORT picks another.
process.env.E2E_PORT ??= "4174";
const port = Number(process.env.E2E_PORT);
// A stand-in for ganjoor-data (the pages of books that are not bundled read it); the server asks it through GANJOOR_DATA_URL.
const dataPort = port + 1;

const sizes = [
  { name: "375", viewport: { width: 375, height: 667 }, phone: true },
  { name: "390", viewport: { width: 390, height: 844 }, phone: true },
  { name: "1280", viewport: { width: 1280, height: 800 }, phone: false },
];

export default defineConfig({
  testDir: "e2e",
  // The visit counter's tests have a build of their own (playwright.stats.config.ts).
  testIgnore: "**/stats/**",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, locale: "fa-IR" },
  webServer: [
    { command: `node e2e/fixtures/ganjoor-data.mjs ${dataPort}`, url: `http://127.0.0.1:${dataPort}/poets/saadi/divan/ghazals/_cat.json`, reuseExistingServer: false },
    {
      // The fixture's answers are kept by the data cache (force-cache), so an old run's must not be served.
      command: `rm -rf .next/cache/fetch-cache && pnpm build && pnpm exec next start -p ${port}`,
      url: `http://localhost:${port}`,
      timeout: 240_000,
      reuseExistingServer: false,
      // The link pages ask the server; nothing here should reach the network.
      env: { API_URL: "http://127.0.0.1:9", NEXT_PUBLIC_UMAMI_WEBSITE_ID: "", UMAMI_URL: "", GANJOOR_DATA_URL: `http://127.0.0.1:${dataPort}` },
    },
  ],
  projects: (["chromium", "webkit"] as const).flatMap((browser) =>
    sizes.map(({ name, viewport, phone }) => ({
      name: `${browser}-${name}`,
      use: {
        ...devices[browser === "chromium" ? "Desktop Chrome" : "Desktop Safari"],
        viewport,
        hasTouch: phone,
        isMobile: phone,
      },
    })),
  ),
});
