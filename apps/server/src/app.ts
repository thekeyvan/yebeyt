import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { routePath } from "hono/route";
import type { Deps } from "./deps.js";
import { ApiError } from "./errors.js";
import { createWeekCloser } from "./leagues.js";
import { requireUser, requireUsername } from "./middleware.js";
import { newRouter } from "./router.js";
import { authRoutes } from "./routes/auth.js";
import { blockRoutes } from "./routes/blocks.js";
import { challengeRoutes } from "./routes/challenges.js";
import { contactRoutes } from "./routes/contacts.js";
import { conversationRoutes } from "./routes/conversations.js";
import { deviceRoutes } from "./routes/devices.js";
import { divanRoutes } from "./routes/divan.js";
import { feedRoutes } from "./routes/feed.js";
import { feedbackRoutes, type UploadBudgets } from "./routes/feedback.js";
import { feedbackAdminRoutes } from "./routes/feedbackAdmin.js";
import { followRoutes } from "./routes/follows.js";
import { friendRoutes } from "./routes/friends.js";
import { gameRoutes } from "./routes/games.js";
import { healthRoutes } from "./routes/health.js";
import { leaderboardRoutes } from "./routes/leaderboards.js";
import { identityRoutes } from "./routes/identities.js";
import { meRoutes } from "./routes/me.js";
import { messageRoutes } from "./routes/messages.js";
import { peopleRoutes } from "./routes/people.js";
import { pictureRoutes } from "./routes/pictures.js";
import { privacyRoutes } from "./routes/privacy.js";
import { progressRoutes } from "./routes/progress.js";
import { publicRoutes } from "./routes/public.js";
import { reactionRoutes } from "./routes/reactions.js";
import { reportRoutes } from "./routes/reports.js";
import { reviewAuthRoutes } from "./routes/reviewAuth.js";
import { scoreRoutes } from "./routes/scores.js";
import { sharedDivanRoutes } from "./routes/sharedDivans.js";
import { statsRoutes } from "./routes/stats.js";
import { suggestionRoutes } from "./routes/suggestions.js";
import { usernameRoutes } from "./routes/usernames.js";

export function createApp(deps: Deps, uploadBudgets?: UploadBudgets) {
  const app = newRouter();

  // One line per request: method, route pattern, status, milliseconds. Nothing else is logged.
  app.use("*", async (c, next) => {
    const start = performance.now();
    await next();
    deps.log(`${c.req.method} ${routePath(c)} ${c.res.status} ${Math.round(performance.now() - start)}ms`);
  });

  // Every JSON body is tiny. Only the admin picture upload (limited in routes/pictures.ts), the divan sync (routes/divan.ts)
  // the contacts' hashes (routes/contacts.ts) and the feedback attachments (routes/feedback.ts) may be larger.
  const smallBodies = bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.json({ error: "payload_too_large" as const }, 413) });
  const hasOwnLimit = (path: string) =>
    path.startsWith("/v1/admin/") || path === "/v1/me/divan" || path === "/v1/people/contacts" || /^\/v1\/feedback\/[^/]+\/(screenshot|recording)$/.test(path);
  app.use("*", (c, next) => (hasOwnLimit(c.req.path) ? next() : smallBodies(c, next)));

  app.onError((err, c) => {
    if (err instanceof ApiError) return c.json({ error: err.code, ...err.extra }, err.status);
    if (err instanceof HTTPException && err.status === 400) return c.json({ error: "invalid_request" as const }, 400);
    // Drizzle's messages carry the SQL parameters, so log only the kind of error.
    deps.log(`unhandled error ${err.name}`);
    return c.json({ error: "internal_error" as const }, 500);
  });
  app.notFound((c) => c.json({ error: "not_found" as const }, 404));

  const user = requireUser(deps);
  app.use("/v1/me", user);
  app.use("/v1/me/*", user);
  app.use("/v1/usernames/*", user);
  for (const path of ["/v1/friend-requests/*", "/v1/friends/*", "/v1/users/*", "/v1/scores", "/v1/daily", "/v1/daily/*", "/v1/leaderboard/*", "/v1/reactions/*", "/v1/feed", "/v1/follows/*", "/v1/people/*"]) app.use(path, user);
  // Messages, blocks, reports, shared divans and games with friends are for people with a username.
  const messaging = ["/v1/blocks/*", "/v1/reports", "/v1/conversations", "/v1/conversations/*", "/v1/messages/*", "/v1/shared-divans", "/v1/shared-divans/*", "/v1/games", "/v1/games/*"];
  for (const path of messaging) app.use(path, user);
  const named = requireUsername(deps);
  // Making a challenge needs a username too; looking one up and answering one do not need an account (routes/challenges.ts).
  app.use("/v1/challenges", user);
  for (const path of [...messaging, "/v1/friend-requests/*", "/v1/friends/*", "/v1/me/blocks", "/v1/me/friends", "/v1/me/friend-requests", "/v1/me/unread", "/v1/me/games", "/v1/me/challenges", "/v1/challenges", "/v1/follows/*"]) app.use(path, named);
  // The first request of a new week closes the leagues of the weeks before it (see src/leagues.ts), before anything reads tiers or standings.
  const closeWeeks = createWeekCloser(deps);
  const afterClose = createMiddleware(async (_c, next) => {
    await closeWeeks();
    await next();
  });
  for (const path of ["/v1/me/stats", "/v1/users/*", "/v1/scores", "/v1/leaderboard/*"]) app.use(path, afterClose);

  app.route("/", healthRoutes(deps));
  app.route("/", authRoutes(deps));
  app.route("/", reviewAuthRoutes(deps));
  app.route("/", meRoutes(deps));
  app.route("/", deviceRoutes(deps));
  app.route("/", identityRoutes(deps));
  app.route("/", progressRoutes(deps));
  app.route("/", divanRoutes(deps));
  app.route("/", feedRoutes(deps));
  app.route("/", friendRoutes(deps));
  app.route("/", followRoutes(deps));
  app.route("/", suggestionRoutes(deps));
  app.route("/", contactRoutes(deps));
  app.route("/", blockRoutes(deps));
  app.route("/", reportRoutes(deps));
  app.route("/", conversationRoutes(deps));
  app.route("/", messageRoutes(deps));
  app.route("/", sharedDivanRoutes(deps));
  app.route("/", gameRoutes(deps));
  app.route("/", challengeRoutes(deps));
  app.route("/", peopleRoutes(deps));
  app.route("/", publicRoutes(deps));
  app.route("/", reactionRoutes(deps));
  app.route("/", scoreRoutes(deps));
  app.route("/", leaderboardRoutes(deps));
  app.route("/", privacyRoutes(deps));
  app.route("/", usernameRoutes(deps));
  app.route("/", pictureRoutes(deps));
  app.route("/", feedbackRoutes(deps, uploadBudgets));
  app.route("/", feedbackAdminRoutes(deps));
  app.route("/", statsRoutes(deps));

  app.openAPIRegistry.registerComponent("securitySchemes", "bearerAuth", { type: "http", scheme: "bearer", bearerFormat: "JWT" });
  app.openAPIRegistry.registerComponent("securitySchemes", "adminAuth", { type: "http", scheme: "bearer" });
  return app;
}
