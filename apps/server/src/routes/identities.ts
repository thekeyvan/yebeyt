import { createRoute, z } from "@hono/zod-openapi";
import { and, asc, eq, sql } from "drizzle-orm";
import { revokeAppleToken } from "../auth/apple.js";
import { verifyGoogleIdToken } from "../auth/providers.js";
import { issueSession } from "../auth/sessions.js";
import { identities } from "../db/schema.js";
import type { Deps } from "../deps.js";
import { ApiError, errorResponse } from "../errors.js";
import { linkIdentity } from "../linking.js";
import { createRateLimiter } from "../rateLimit.js";
import { newRouter } from "../router.js";
import { userSchema } from "../schemas.js";
import { getUserView } from "../users.js";
import { appleBody, googleBody, verifyAppleBody } from "./auth.js";

const security = [{ bearerAuth: [] }];
const HOUR_MS = 3_600_000;
export const LINK_CALLS_PER_HOUR = 10;
const RELAY_DOMAIN = "@privaterelay.appleid.com";

const providerSchema = z.enum(["apple", "google"]);

const identitySchema = z
  .object({
    provider: providerSchema,
    email: z.string().nullable().openapi({ description: "The verified email of this sign-in, for display only; null when the provider gave none." }),
    relay: z.boolean().openapi({ description: "An Apple private relay address (show «مخفی»)." }),
    createdAt: z.iso.datetime(),
  })
  .openapi("Identity");
const identitiesSchema = z.object({ items: z.array(identitySchema) }).openapi("Identities");

const linkBody = z
  .discriminatedUnion("provider", [
    appleBody.extend({ provider: z.literal("apple") }),
    googleBody.extend({ provider: z.literal("google") }),
  ])
  .openapi("LinkIdentityRequest");

const linkedSchema = z
  .object({
    linked: z.literal(true),
    switched: z.boolean().openapi({ description: "True when my account was empty and moved into the account that owns this sign-in: `accessToken`, `refreshToken` and `user` are then that account's, and my old session has ended." }),
    user: userSchema,
    accessToken: z.string().optional().openapi({ description: "Only with `switched`." }),
    refreshToken: z.string().optional().openapi({ description: "Only with `switched`." }),
  })
  .openapi("LinkIdentityResponse");

export function identityRoutes(deps: Deps) {
  const app = newRouter();
  const { db } = deps;
  const limiter = createRateLimiter(LINK_CALLS_PER_HOUR, HOUR_MS, deps.now);

  app.openapi(
    createRoute({
      method: "get",
      path: "/v1/me/identities",
      tags: ["me"],
      summary: "The sign-in methods linked to my account",
      description: "Never the provider's account id and never a token. The email is for display only.",
      security,
      responses: {
        200: { description: "Oldest first.", content: { "application/json": { schema: identitiesSchema } } },
        401: errorResponse("Not signed in."),
      },
    }),
    async (c) => {
      const rows = await db.select().from(identities).where(eq(identities.userId, c.get("userId"))).orderBy(asc(identities.createdAt), asc(identities.id));
      const items = rows.map((r) => ({ provider: r.provider, email: r.email, relay: r.provider === "apple" && (r.email?.endsWith(RELAY_DOMAIN) ?? false), createdAt: r.createdAt.toISOString() }));
      return c.json({ items }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/v1/me/identities",
      tags: ["me"],
      summary: "Link an Apple or Google sign-in to my account",
      description:
        `The body is a sign-in as \`/v1/auth/apple\` or \`/v1/auth/google\` takes it, plus \`provider\`; it is verified the same way (${LINK_CALLS_PER_HOUR} link and unlink calls an hour per user). ` +
        "A sign-in nobody has used joins my account. One that is already mine changes nothing. One that belongs to an account with no username yet moves that account into mine. When my account has no username and theirs has one, mine moves into theirs: `switched` is true and the answer holds a new session for that account (mine has ended). " +
        "Two accounts that both have usernames are never merged: 409 `identity_in_use` with the other username. I already have a sign-in of that provider with another id: 409 `provider_taken`.",
      security,
      request: { body: { required: true, content: { "application/json": { schema: linkBody } } } },
      responses: {
        200: { description: "Linked (or already linked, or switched).", content: { "application/json": { schema: linkedSchema } } },
        400: errorResponse("invalid_request."),
        401: errorResponse("Not signed in, or the provider's token is invalid, expired or not for this app."),
        409: errorResponse("identity_in_use (with `username`: the account this sign-in belongs to; null when it has none) or provider_taken."),
        429: errorResponse("rate_limited."),
      },
    }),
    async (c) => {
      const me = c.get("userId");
      if (!limiter.take(me)) throw new ApiError(429, "rate_limited");
      const body = c.req.valid("json");
      const { identity, sealed } = body.provider === "apple" ? await verifyAppleBody(deps, body) : { identity: await verifyGoogleIdToken(body.idToken, deps), sealed: null };
      const result = await linkIdentity(db, me, body.provider, identity, sealed);
      if (result.kind === "provider_taken") throw new ApiError(409, "provider_taken");
      if (result.kind === "in_use") throw new ApiError(409, "identity_in_use", { username: result.username });
      const user = (await getUserView(db, result.userId))!;
      if (result.kind === "linked") return c.json({ linked: true as const, switched: false, user }, 200);
      return c.json({ linked: true as const, switched: true, user, ...(await issueSession(deps, result.userId)) }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "delete",
      path: "/v1/me/identities/{provider}",
      tags: ["me"],
      summary: "Unlink a sign-in method",
      description: "Not the last one (409 `last_identity`). An Apple sign-in is revoked at Apple first, as account deletion does; if Apple cannot be reached nothing is removed (502 `apple_revoke_failed`) and the call can be repeated.",
      security,
      request: { params: z.object({ provider: providerSchema }) },
      responses: {
        204: { description: "Unlinked." },
        401: errorResponse("Not signed in."),
        404: errorResponse("not_found: that provider is not linked."),
        409: errorResponse("last_identity."),
        429: errorResponse("rate_limited."),
        502: errorResponse("Apple could not be reached; nothing was removed."),
      },
    }),
    async (c) => {
      const me = c.get("userId");
      if (!limiter.take(me)) throw new ApiError(429, "rate_limited");
      const { provider } = c.req.valid("param");
      const rows = await db.select().from(identities).where(eq(identities.userId, me));
      const target = rows.find((r) => r.provider === provider);
      if (!target) throw new ApiError(404, "not_found");
      if (rows.length < 2) throw new ApiError(409, "last_identity");
      if (target.appleRefreshToken) await revokeAppleToken(deps, target.appleRefreshToken);
      // Deleting only while another sign-in remains keeps two parallel unlinks from leaving none.
      const removed = await db.delete(identities).where(and(eq(identities.id, target.id), sql`(select count(*) from identities where user_id = ${me}) > 1`)).returning({ id: identities.id });
      if (removed.length === 0) throw new ApiError(409, "last_identity");
      return c.body(null, 204);
    },
  );

  return app;
}
