import { createRoute, z } from "@hono/zod-openapi";
import { and, eq } from "drizzle-orm";
import { follows, users } from "../db/schema.js";
import type { Deps } from "../deps.js";
import { ApiError, errorResponse } from "../errors.js";
import { areFriends, findByUsername } from "../people.js";
import { createRateLimiter } from "../rateLimit.js";
import { newRouter } from "../router.js";
import { usernameSchema } from "../schemas.js";
import { isBlocked, lockPair } from "../social.js";

const security = [{ bearerAuth: [] }];

export function followRoutes(deps: Deps) {
  const app = newRouter();
  const { db } = deps;
  const limiter = createRateLimiter(120, 60_000, deps.now);

  const request = { params: z.object({ username: usernameSchema }) };
  const responses = {
    204: { description: "Done." },
    400: errorResponse("invalid_request: that is yourself."),
    401: errorResponse("Not signed in."),
    403: errorResponse("username_required: set a username first."),
    404: errorResponse("No user with that username, or one of us blocked the other."),
    429: errorResponse("Too many requests (120 a minute per user)."),
  };

  app.openapi(
    createRoute({
      method: "post",
      path: "/v1/follows/{username}",
      tags: ["follows"],
      summary: "Follow someone",
      description:
        "One way, no approval: their public activity then shows in my «تازه‌ها». Idempotent. Only a public page can be followed (a friend can be followed on a private one too); " +
        "a private page that is not a friend's answers 409 `private`. There are no follower counts.",
      security,
      request,
      responses: { ...responses, 409: errorResponse("private: their page is private and we are not friends. Send a friend request instead.") },
    }),
    async (c) => {
      const me = c.get("userId");
      if (!limiter.take(me)) throw new ApiError(429, "rate_limited");
      const person = await findByUsername(db, c.req.valid("param").username);
      if (!person) throw new ApiError(404, "not_found");
      if (person.id === me) throw new ApiError(400, "invalid_request");
      await db.transaction(async (tx) => {
        if ((await lockPair(tx, me, person.id)).blocked) throw new ApiError(404, "not_found");
        // A share lock on the page: turning it private at the same moment waits for this follow, then removes it.
        const [page] = await tx.select({ visibility: users.visibility }).from(users).where(eq(users.id, person.id)).for("share");
        if (!page) throw new ApiError(404, "not_found");
        if (page.visibility === "private" && !(await areFriends(tx, me, person.id))) throw new ApiError(409, "private");
        await tx.insert(follows).values({ followerId: me, followeeId: person.id, createdAt: deps.now() }).onConflictDoNothing();
      });
      return c.body(null, 204);
    },
  );

  app.openapi(
    createRoute({
      method: "delete",
      path: "/v1/follows/{username}",
      tags: ["follows"],
      summary: "Stop following someone",
      description: "Idempotent and silent. Works when their page turned private. A blocked pair answers 404, as everywhere (a block already removed the follows).",
      security,
      request,
      responses,
    }),
    async (c) => {
      const me = c.get("userId");
      if (!limiter.take(me)) throw new ApiError(429, "rate_limited");
      const person = await findByUsername(db, c.req.valid("param").username);
      if (!person) throw new ApiError(404, "not_found");
      if (person.id === me) throw new ApiError(400, "invalid_request");
      if (await isBlocked(db, me, person.id)) throw new ApiError(404, "not_found");
      await db.delete(follows).where(and(eq(follows.followerId, me), eq(follows.followeeId, person.id)));
      return c.body(null, 204);
    },
  );

  return app;
}
