import { createRoute, z } from "@hono/zod-openapi";
import { and, desc, eq, notInArray } from "drizzle-orm";
import { decodeJwt } from "jose";
import { deviceTokens } from "../db/schema.js";
import type { Deps } from "../deps.js";
import { errorResponse } from "../errors.js";
import { newRouter } from "../router.js";

const security = [{ bearerAuth: [] }];
/** An APNs device token is 32 bytes (64 hex characters) today; Apple allows it to grow. */
const tokenSchema = z.string().regex(/^[0-9a-fA-F]{32,200}$/).transform((t) => t.toLowerCase());

/** A person's phones that get pushes: the newest by registration. */
export const MAX_DEVICES = 10;

export function deviceRoutes(deps: Deps) {
  const app = newRouter();
  const { db } = deps;

  app.openapi(
    createRoute({
      method: "put",
      path: "/v1/me/devices",
      tags: ["me"],
      summary: "Register this phone for pushes",
      description:
        "`token` is the APNs device token in hex; `environment` is `sandbox` for builds from Xcode and `production` for TestFlight and the App Store. The token then belongs to me: one a phone had for another account moves to this one. Idempotent. " +
        "Pushes never carry the text of a message; without the server's APNs key nothing is sent.",
      security,
      request: { body: { required: true, content: { "application/json": { schema: z.strictObject({ token: tokenSchema, environment: z.enum(["sandbox", "production"]) }).openapi("DeviceBody") } } } },
      responses: { 204: { description: "Registered." }, 400: errorResponse("Bad request."), 401: errorResponse("Not signed in.") },
    }),
    async (c) => {
      const { token, environment } = c.req.valid("json");
      const userId = c.get("userId");
      const sid = decodeJwt(c.req.header("authorization")!.slice("Bearer ".length)).sid; // the middleware has checked the token
      const familyId = typeof sid === "string" && z.uuid().safeParse(sid).success ? sid : null;
      const values = { userId, token, environment, familyId, updatedAt: deps.now() };
      await db.insert(deviceTokens).values(values).onConflictDoUpdate({ target: deviceTokens.token, set: { userId, environment, familyId, updatedAt: values.updatedAt } });
      // Only the newest ten phones of a person keep getting pushes.
      await db.delete(deviceTokens).where(
        and(
          eq(deviceTokens.userId, userId),
          notInArray(deviceTokens.id, db.select({ id: deviceTokens.id }).from(deviceTokens).where(eq(deviceTokens.userId, userId)).orderBy(desc(deviceTokens.updatedAt)).limit(MAX_DEVICES)),
        ),
      );
      return c.body(null, 204);
    },
  );

  app.openapi(
    createRoute({
      method: "delete",
      path: "/v1/me/devices/{token}",
      tags: ["me"],
      summary: "Stop pushes to this phone for me",
      description: "Call it before signing out. Idempotent; a token that is not mine is left alone.",
      security,
      request: { params: z.object({ token: tokenSchema }) },
      responses: { 204: { description: "Done." }, 400: errorResponse("Bad request."), 401: errorResponse("Not signed in.") },
    }),
    async (c) => {
      await db.delete(deviceTokens).where(and(eq(deviceTokens.token, c.req.valid("param").token), eq(deviceTokens.userId, c.get("userId"))));
      return c.body(null, 204);
    },
  );

  return app;
}
