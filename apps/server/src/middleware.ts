import { eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { verifyAccessClaims } from "./auth/sessions.js";
import { constantTimeEqual } from "./crypto.js";
import { users } from "./db/schema.js";
import type { AppEnv, Deps } from "./deps.js";
import { ApiError } from "./errors.js";

const bearer = (header: string | undefined): string | null => {
  const m = /^Bearer (\S+)$/.exec(header ?? "");
  return m?.[1] ?? null;
};

/** Requires a valid access token for a user that still exists; sets `userId`. */
export const requireUser = (deps: Deps) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const token = bearer(c.req.header("authorization"));
    if (!token) throw new ApiError(401, "unauthorized");
    const { userId, sid } = await verifyAccessClaims(deps, token);
    const [user] = await deps.db.select({ id: users.id }).from(users).where(eq(users.id, userId));
    if (!user) throw new ApiError(401, "unauthorized");
    c.set("userId", userId);
    c.set("sid", sid);
    await next();
  });

/** Like `requireUser`, but a request with no Authorization header goes on as a guest. A token that is sent must be valid. */
export const optionalUser = (deps: Deps) => {
  const required = requireUser(deps);
  return createMiddleware<AppEnv>((c, next) => (c.req.header("authorization") ? required(c, next) : next()));
};

/** Requires `Authorization: Bearer <ADMIN_TOKEN>`. */
export const requireAdmin = (deps: Deps) =>
  createMiddleware(async (c, next) => {
    const token = bearer(c.req.header("authorization"));
    if (!token || !constantTimeEqual(token, deps.config.adminToken)) throw new ApiError(401, "unauthorized");
    await next();
  });

/** Requires the signed-in user (after `requireUser`) to have a username. */
export const requireUsername = (deps: Deps) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const [user] = await deps.db.select({ username: users.username }).from(users).where(eq(users.id, c.get("userId")));
    if (!user?.username) throw new ApiError(403, "username_required");
    await next();
  });
