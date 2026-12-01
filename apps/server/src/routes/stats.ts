import { createRoute } from "@hono/zod-openapi";
import { countStats } from "@yebeyt/stats";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import type { Deps } from "../deps.js";
import { ApiError, errorResponse } from "../errors.js";
import { createRateLimiter } from "../rateLimit.js";
import { newRouter } from "../router.js";
import { statsRequestSchema } from "../stats.js";

/**
 * The iPhone app's usage stats: it posts which screens were opened and a few named events, and this server hands them to our own Umami over the
 * private network (the web app's own server does the same for the browser, so only `ios` comes here). No account is read (an Authorization header or cookie is ignored, nobody is looked up), the caller's
 * address is used only as an in-memory key for the rate limit and goes nowhere else, and the caller's user agent is replaced by one made from
 * the app, device class and system version.
 */
export function statsRoutes(deps: Deps) {
  const app = newRouter();
  const perAddress = createRateLimiter(60, 60_000, deps.now);

  app.use("/v1/stats", bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: "payload_too_large" as const }, 413) }));

  // The key is the client's address as Railway gives it (X-Real-IP); it is only ever a key in memory.
  app.use(
    "/v1/stats",
    createMiddleware(async (c, next) => {
      if (!perAddress.take(c.req.header("x-real-ip")?.trim() || "unknown")) throw new ApiError(429, "rate_limited");
      await next();
    }),
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/v1/stats",
      tags: ["stats"],
      summary: "Count which screens and events an app used, with no account, name or text",
      description:
        "Sent by the iPhone app (`app` must be `ios`), without signing in (an Authorization header and cookies are ignored). Screens are named from a fixed list or are a poem's path; events are a fixed list. The visitor is a random id the device makes anew every day and never links to an account. It is passed to our own Umami and stored nowhere here. Answers 204 even when Umami is not set up or does not answer.",
      request: { body: { required: true, content: { "application/json": { schema: statsRequestSchema } } } },
      responses: {
        204: { description: "Taken (or dropped quietly)." },
        400: errorResponse("Does not follow the format, or carries anything outside it."),
        413: errorResponse("Larger than 16 KB."),
        429: errorResponse("Too many calls from one address."),
      },
    }),
    async (c) => {
      const batch = c.req.valid("json");
      const { umamiUrl, umamiIosWebsiteId } = deps.config;
      if (!umamiUrl || !umamiIosWebsiteId) return c.body(null, 204);
      await countStats(umamiUrl, umamiIosWebsiteId, batch, deps.fetch);
      return c.body(null, 204);
    },
  );

  return app;
}
