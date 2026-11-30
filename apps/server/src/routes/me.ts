import { createRoute, z } from "@hono/zod-openapi";
import { and, eq, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { revokeAppleToken } from "../auth/apple.js";
import { isUniqueViolation } from "../db/index.js";
import { identities, users } from "../db/schema.js";
import type { Deps } from "../deps.js";
import { ApiError, errorResponse } from "../errors.js";
import { leaveGames } from "../games.js";
import { displayNameSchema, normalizeDisplayName } from "../profile.js";
import { newRouter } from "../router.js";
import { avatarSchema, userSchema, usernameSchema, visibilitySchema } from "../schemas.js";
import { normalizeUsername, USERNAME_CHANGE_DAYS, usernameProblem } from "../usernames.js";
import { getUserView } from "../users.js";
import { setVisibility } from "../visibility.js";

const security = [{ bearerAuth: [] }];
const DAY_MS = 24 * 60 * 60 * 1000;

export function meRoutes(deps: Deps) {
  const app = newRouter();
  const { db } = deps;

  app.openapi(
    createRoute({
      method: "get",
      path: "/v1/me",
      tags: ["me"],
      summary: "The signed-in user",
      security,
      responses: {
        200: { description: "The user.", content: { "application/json": { schema: userSchema } } },
        401: errorResponse("Not signed in."),
      },
    }),
    async (c) => c.json((await getUserView(db, c.get("userId")))!, 200),
  );

  app.openapi(
    createRoute({
      method: "delete",
      path: "/v1/me",
      tags: ["me"],
      summary: "Delete the account and everything stored for it",
      description: "Also removes its friendships and friend requests, its blocks, chats with their messages (the other person loses the chat), shared divans, challenges with all their results, and its results on other people's challenges. Waiting games it made go; its active games end with the other player as winner (and the other keeps the finished game). Revokes the Apple token when there is one. If Apple cannot be reached the account is kept (502) so the call can be repeated.",
      security,
      responses: {
        204: { description: "Deleted." },
        401: errorResponse("Not signed in."),
        502: errorResponse("Apple could not be reached; nothing was deleted."),
      },
    }),
    async (c) => {
      const userId = c.get("userId");
      const apple = await db
        .select({ token: identities.appleRefreshToken })
        .from(identities)
        .where(and(eq(identities.userId, userId), isNotNull(identities.appleRefreshToken)));
      for (const { token } of apple) if (token) await revokeAppleToken(deps, token);
      await leaveGames(deps, userId);
      await db.delete(users).where(eq(users.id, userId)); // sessions, identities, progress, divan, privacy settings, friendships and friend requests, player rows, challenges and results go with it
      return c.body(null, 204);
    },
  );

  app.openapi(
    createRoute({
      method: "put",
      path: "/v1/me/profile",
      tags: ["me"],
      summary: "Set the display name",
      description: "The name the person shows to friends (from Apple or Google, or typed). Stored only as a display name.",
      security,
      request: { body: { required: true, content: { "application/json": { schema: z.object({ displayName: displayNameSchema }).openapi("SetProfileRequest") } } } },
      responses: {
        200: { description: "The user with the new display name.", content: { "application/json": { schema: userSchema } } },
        400: errorResponse("invalid_request: empty, longer than 30 characters, or with control characters."),
        401: errorResponse("Not signed in."),
      },
    }),
    async (c) => {
      const userId = c.get("userId");
      await db.update(users).set({ displayName: normalizeDisplayName(c.req.valid("json").displayName) }).where(eq(users.id, userId));
      return c.json((await getUserView(db, userId))!, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "put",
      path: "/v1/me/news",
      tags: ["me"],
      summary: "Choose whether to get news and offers by email",
      description: "Off by default. `optIn: true` records now as the time of the choice (a repeat keeps the first time); `false` clears it. Only the person's own choice sends anything: the email is the one in `GET /v1/me`.",
      security,
      request: { body: { required: true, content: { "application/json": { schema: z.object({ optIn: z.boolean() }).strict().openapi("SetNewsRequest") } } } },
      responses: {
        200: { description: "The user with the new choice.", content: { "application/json": { schema: userSchema } } },
        400: errorResponse("invalid_request: `optIn` is missing or not a boolean."),
        401: errorResponse("Not signed in."),
      },
    }),
    async (c) => {
      const userId = c.get("userId");
      const { optIn } = c.req.valid("json");
      await db
        .update(users)
        .set({ newsOptInAt: optIn ? sql`coalesce(${users.newsOptInAt}, ${deps.now().toISOString()}::timestamptz)` : null })
        .where(eq(users.id, userId));
      return c.json((await getUserView(db, userId))!, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "put",
      path: "/v1/me/avatar",
      tags: ["me"],
      summary: "Set the avatar",
      description: "Six parts, each an id from the app's catalogue (the server checks only their shape). Replaces the whole avatar.",
      security,
      request: { body: { required: true, content: { "application/json": { schema: avatarSchema } } } },
      responses: {
        200: { description: "The user with the new avatar.", content: { "application/json": { schema: userSchema } } },
        400: errorResponse("invalid_request: a part is missing, empty, longer than 32 characters or not lowercase letters, digits and dashes."),
        401: errorResponse("Not signed in."),
      },
    }),
    async (c) => {
      const userId = c.get("userId");
      await db.update(users).set({ avatar: c.req.valid("json") }).where(eq(users.id, userId));
      return c.json((await getUserView(db, userId))!, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "put",
      path: "/v1/me/username",
      tags: ["me"],
      summary: "Set or change the username",
      description: `Free the first time; later changes only ${USERNAME_CHANGE_DAYS} days after the last one. The onboarding choice of the page, \`visibility\`, may be sent with it (as \`PUT /v1/me/visibility\`); it is applied even when the username is the same.`,
      security,
      request: { body: { required: true, content: { "application/json": { schema: z.object({ username: usernameSchema, visibility: visibilitySchema.optional() }).openapi("SetUsernameRequest") } } } },
      responses: {
        200: { description: "The user with the new username.", content: { "application/json": { schema: userSchema } } },
        400: errorResponse("The name breaks the rules (username_too_short, username_too_long, username_bad_chars, username_reserved)."),
        401: errorResponse("Not signed in."),
        409: errorResponse("username_taken, or username_change_too_soon with `allowedAt`."),
      },
    }),
    async (c) => {
      const userId = c.get("userId");
      const { visibility } = c.req.valid("json");
      const username = normalizeUsername(c.req.valid("json").username);
      const problem = usernameProblem(username);
      if (problem) throw new ApiError(400, `username_${problem}`);

      const [user] = await db.select().from(users).where(eq(users.id, userId));
      if (user!.username === username) {
        if (visibility) await setVisibility(db, userId, visibility);
        return c.json((await getUserView(db, userId))!, 200);
      }

      // The 30-day rule lives in the UPDATE itself, so two parallel changes cannot both pass it.
      const now = deps.now();
      const eligibleSince = new Date(now.getTime() - USERNAME_CHANGE_DAYS * DAY_MS);
      let changed;
      try {
        changed = await db
          .update(users)
          .set({ username, usernameChangedAt: now })
          .where(and(eq(users.id, userId), or(isNull(users.username), isNull(users.usernameChangedAt), lte(users.usernameChangedAt, eligibleSince))))
          .returning({ id: users.id });
      } catch (e) {
        if (isUniqueViolation(e)) throw new ApiError(409, "username_taken");
        throw e;
      }
      if (changed.length === 0) {
        const [current] = await db.select({ changedAt: users.usernameChangedAt }).from(users).where(eq(users.id, userId));
        const allowedAt = new Date(current!.changedAt!.getTime() + USERNAME_CHANGE_DAYS * DAY_MS);
        throw new ApiError(409, "username_change_too_soon", { allowedAt: allowedAt.toISOString() });
      }
      if (visibility) await setVisibility(db, userId, visibility);
      return c.json((await getUserView(db, userId))!, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "put",
      path: "/v1/me/visibility",
      tags: ["me"],
      summary: "Make my page public or private",
      description:
        "`public`: anyone signed in sees my page and what my settings show to everyone, and may follow me. `private`: only friends see it, and `everyone` in my settings acts as `friends`. " +
        "Going private removes the follows of everyone who is not my friend. New accounts are private until they choose.",
      security,
      request: { body: { required: true, content: { "application/json": { schema: z.object({ visibility: visibilitySchema }).strict().openapi("SetVisibilityRequest") } } } },
      responses: {
        200: { description: "The user with the new visibility.", content: { "application/json": { schema: userSchema } } },
        400: errorResponse("invalid_request: `visibility` is missing or not `public` or `private`."),
        401: errorResponse("Not signed in."),
      },
    }),
    async (c) => {
      const userId = c.get("userId");
      await setVisibility(db, userId, c.req.valid("json").visibility);
      return c.json((await getUserView(db, userId))!, 200);
    },
  );

  const tasteItems = z.array(z.string().regex(/^[a-z0-9_-]{1,40}$/)).max(30);
  app.openapi(
    createRoute({
      method: "put",
      path: "/v1/me/taste",
      tags: ["me"],
      summary: "Tell the server the poets and moods I chose in onboarding",
      description: "Replaces both lists (slugs, as the app names them). Used only to suggest people with the same taste (`GET /v1/people/suggestions`); it is never shown to others.",
      security,
      request: { body: { required: true, content: { "application/json": { schema: z.object({ poets: tasteItems, moods: tasteItems }).strict().openapi("SetTasteRequest") } } } },
      responses: {
        204: { description: "Saved." },
        400: errorResponse("invalid_request: a list is missing, longer than 30 or holds something that is not a slug."),
        401: errorResponse("Not signed in."),
      },
    }),
    async (c) => {
      const { poets, moods } = c.req.valid("json");
      await db.update(users).set({ tastePoets: [...new Set(poets)], tasteMoods: [...new Set(moods)] }).where(eq(users.id, c.get("userId")));
      return c.body(null, 204);
    },
  );

  return app;
}
