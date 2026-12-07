import { createRoute, z } from "@hono/zod-openapi";
import { createHash, timingSafeEqual } from "node:crypto";
import { issueSession } from "../auth/sessions.js";
import type { Deps } from "../deps.js";
import { ApiError, errorResponse } from "../errors.js";
import { createRateLimiter } from "../rateLimit.js";
import { ensureTester, TESTERS } from "../reviewAccount.js";
import { newRouter } from "../router.js";
import { sessionSchema } from "../schemas.js";
import { getUserView } from "../users.js";

const body = z.object({ username: z.string().min(1).max(128), password: z.string().min(1).max(256) }).openapi("ReviewSignInRequest");

const digest = (text: string) => createHash("sha256").update(text).digest();

/** This many wrong tries from one address close the route for that address (429) until the window ends. There is no cap over all addresses: it could only shut the right password out, and the password is 16 or more characters. */
const FAILURES_PER_ADDRESS = 5;
const WINDOW_MS = 15 * 60_000;

/**
 * The one sign-in that is not Apple or Google, for the App Review and Google Play testers: two fixed accounts, `demo.apple` and `demo.google`
 * (src/reviewAccount.ts), both with the password of `REVIEW_PASSWORD`; there is no registration. The route exists only while that is set (404 otherwise).
 * The password is compared through hashes in constant time and every failure is the same 401. Wrong tries are counted by `X-Real-IP` (as in routes/stats.ts,
 * in memory only) and in all; what other addresses did never closes it to this one. Nothing sent is logged.
 */
export function reviewAuthRoutes(deps: Deps) {
  const app = newRouter();
  const perAddress = createRateLimiter(FAILURES_PER_ADDRESS, WINDOW_MS, deps.now);

  app.openapi(
    createRoute({
      method: "post",
      path: "/v1/auth/review",
      tags: ["auth"],
      summary: "Sign in as a tester of App Review",
      description:
        "For the App Review and Google Play testers only: the `username` is `demo.apple` or `demo.google` and the password the one the owner gave them; answered 404 unless the server has `REVIEW_PASSWORD`. " +
        "Each sign-in makes the account complete again (friends, chats, a shared divan, a game) before answering. 5 wrong tries from one address (`X-Real-IP`) in 15 minutes close it for that address (429); other addresses are not affected.",
      request: { body: { required: true, content: { "application/json": { schema: body } } } },
      responses: {
        200: { description: "Signed in.", content: { "application/json": { schema: sessionSchema } } },
        400: errorResponse("Bad request."),
        401: errorResponse("invalid_token: the user name or password is wrong."),
        404: errorResponse("not_found: the server has no tester accounts."),
        429: errorResponse("rate_limited."),
      },
    }),
    async (c) => {
      const expected = deps.config.reviewPassword;
      if (!expected) throw new ApiError(404, "not_found");
      const address = c.req.header("x-real-ip")?.trim() || "unknown";
      if (!perAddress.fits(address, 1)) throw new ApiError(429, "rate_limited");
      const given = c.req.valid("json");
      const who = TESTERS[given.username.trim().toLowerCase() as keyof typeof TESTERS];
      const samePassword = timingSafeEqual(digest(given.password), digest(expected));
      if (!who || !samePassword) {
        perAddress.spend(address, 1);
        throw new ApiError(401, "invalid_token");
      }
      const userId = await ensureTester(deps, who);
      return c.json({ ...(await issueSession(deps, userId)), user: (await getUserView(deps.db, userId))! }, 200);
    },
  );

  return app;
}
