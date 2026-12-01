import { createRoute } from "@hono/zod-openapi";
import { pickUmamiPayload, sendToUmami } from "@yebeyt/stats";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import type { Deps } from "../deps.js";
import { ApiError, errorResponse } from "../errors.js";
import { createRateLimiter } from "../rateLimit.js";
import { newRouter } from "../router.js";
import { statsRequestSchema, umamiPayloads, umamiUserAgent } from "../stats.js";

/**
 * The apps' usage stats: the iPhone app and the web app post which screens were opened and a few named events, and this server hands them to
 * our own Umami over the private network. No account is read (an Authorization header or cookie is ignored, nobody is looked up), the caller's
 * address is used only as an in-memory key for the rate limit and goes nowhere else, and the caller's user agent is replaced by one made from
 * the app, device class and system version.
 */
export function statsRoutes(deps: Deps) {
  const app = newRouter();
  // The web app reaches this server from its own door's one address, so its budget is far larger; the door limits each browser itself.
  const iosPerAddress = createRateLimiter(60, 60_000, deps.now);
  const webPerAddress = createRateLimiter(3000, 60_000, deps.now);

  app.use("/v1/stats", bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: "payload_too_large" as const }, 413) }));

  // The key is the client's address as Railway gives it (X-Real-IP), together with the app; it is only ever a key in memory. The app is read from the body (already cut at 16 KB).
  app.use(
    "/v1/stats",
    createMiddleware(async (c, next) => {
      const address = c.req.header("x-real-ip")?.trim() || "unknown";
      const web = ((await c.req.raw.clone().json().catch(() => undefined)) as { app?: unknown } | undefined)?.app === "web";
      if (!(web ? webPerAddress : iosPerAddress).take(address)) throw new ApiError(429, "rate_limited");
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
        "Sent by the iPhone app and the web app, without signing in (an Authorization header and cookies are ignored). Screens are named from a fixed list or are a poem's path; events are a fixed list. The visitor is a random id the device makes anew every day and never links to an account. It is passed to our own Umami and stored nowhere here. Answers 204 even when Umami is not set up or does not answer.",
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
      const { umamiUrl, umamiIosWebsiteId, umamiWebappWebsiteId } = deps.config;
      const websiteId = batch.app === "ios" ? umamiIosWebsiteId : umamiWebappWebsiteId;
      if (!umamiUrl || !websiteId) return c.body(null, 204);
      const payloads = umamiPayloads(batch, websiteId).map((p) => pickUmamiPayload(p, { id: true, data: true, tag: true }));
      await sendToUmami(umamiUrl, payloads, umamiUserAgent(batch.app, batch.device, batch.system), deps.fetch);
      return c.body(null, 204);
    },
  );

  return app;
}
