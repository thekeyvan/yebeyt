import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

/** Next's own inline scripts (hydration data) need 'unsafe-inline'; the dev server also needs eval. */
const scriptSrc = process.env.NODE_ENV === "production" ? "'self' 'unsafe-inline'" : "'self' 'unsafe-inline' 'unsafe-eval'";

export const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src ${scriptSrc}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "media-src 'self' https://i.ganjoor.net",
      "font-src 'self'",
      "connect-src 'self' https://api.ganjoor.net",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https://app.yebeyt.com",
      "frame-ancestors 'none'",
    ].join("; "),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const config: NextConfig = {
  output: "standalone",
  // The workspace root, so the standalone build traces files of the packages next to the app.
  outputFileTracingRoot: fileURLToPath(new URL("../../", import.meta.url)),
  // The home, poet, section and poem pages read the bundled poetry data (apps/web/data, copied by scripts/copy-data.mjs) with fs at run time, so the standalone output must carry it.
  // The canvas module loads its binary from a platform package (`@napi-rs/canvas-linux-x64-gnu` on Railway) which the trace does not follow (neither it nor the link to it beside the main package), so both are named here.
  outputFileTracingIncludes: { "/": ["./data/*.json"], "/**": ["./data/*.json", "./data/fonts/*.ttf", "../../node_modules/.pnpm/@napi-rs+canvas*/node_modules/@napi-rs/**/*"] },
  // The share cards are drawn by @napi-rs/canvas, a native module: Next leaves it out of the bundle and the standalone output carries its binary.
  serverExternalPackages: ["@napi-rs/canvas"],
  // The build checks the app only: test/ and e2e/ import files of other apps (apps/webapp) that the Docker image does not have. `pnpm typecheck` checks everything.
  typescript: { tsconfigPath: "tsconfig.build.json" },
  poweredByHeader: false,
  // Our bounded in-memory cache (cache-handler.cjs) is the only page cache: nothing is written to disk, and Next's own memory copy is off.
  cacheHandler: fileURLToPath(new URL("./cache-handler.cjs", import.meta.url)),
  cacheMaxMemorySize: 0,
  // The face is drawn by a TypeScript package of the workspace, which Next compiles with the app.
  transpilePackages: ["@yebeyt/avatar", "@yebeyt/stats"],
  // One 404 page for URLs that match no route: with two root layouts (Persian and English) there is no layout to build it in.
  experimental: { globalNotFound: true },
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

export default config;
