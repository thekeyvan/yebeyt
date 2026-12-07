import { createRoute, z } from "@hono/zod-openapi";
import { and, asc, eq, ne, or, type SQLWrapper, sql } from "drizzle-orm";
import { type ActivityRow, cursorSchema, dailyRows, itemOf, nextCursorOf, PAGE_SIZE, parseCursor, reactionRows } from "../activity.js";
import { badgesOf } from "../badges.js";
import { follows, friendships, privacySettings, users } from "../db/schema.js";
import type { Deps } from "../deps.js";
import { ApiError, errorResponse } from "../errors.js";
import { leagueOf } from "../leagues.js";
import { canMessage } from "../messaging.js";
import { canPlay, canPlaySchema, findByUsername, friendshipOf, friendshipSchema, friendshipSql, shortPersonSchema } from "../people.js";
import { createRateLimiter } from "../rateLimit.js";
import { newRouter } from "../router.js";
import { isBlocked, notBlockedWith } from "../social.js";
import { weekPointsOf } from "../scores.js";
import { coupletKeySchema, usernameSchema, visibilitySchema } from "../schemas.js";
import { DEMO_PREFIX, normalizeUsername } from "../usernames.js";
import { weekOf } from "../week.js";
import { allows, AUDIENCE_DEFAULTS, mayFollow } from "../visibility.js";

const security = [{ bearerAuth: [] }];
const SEARCH_MIN = 2;
const SEARCH_MAX_RESULTS = 20;

const profileSchema = shortPersonSchema
  .extend({
    friendsCount: z.number().int(),
    friendship: friendshipSchema,
    isFriend: z.boolean().openapi({ description: "`friendship` is `friends`." }),
    canMessage: z.boolean().openapi({ description: "I may write to them now: nobody blocked the other, and their «بهم پیام بده» lets me (or they already wrote to me in our chat). Never for myself." }),
    league: z.object({ tier: z.number().int().min(0).max(4) }).nullable().openapi({ description: "This week's tier; null before their first score of the week, and for a stranger who keeps off the global leaderboard (same rule as `weekPoints`)." }),
    weekPoints: z.number().int().nullable().openapi({ description: "Only for a friend, for yourself, or someone who allows the global leaderboard; else null." }),
    visibility: visibilitySchema,
    following: z.boolean().openapi({ description: "I follow them. A friend is in my feed without it." }),
    canFollow: z.boolean().openapi({ description: "I may follow them: not myself, and their page is public (or we are friends)." }),
    canSeeActivity: z.boolean().openapi({ description: "I may open their page: it is public, or we are friends, or it is mine. When false the app shows the lock card and «دوستی بخواه»; `badges` is then empty." }),
    badges: z.array(z.string()).openapi({ description: "The badge ids they earned that the server can tell (`streak7`, `firstMosh`); empty while `canSeeActivity` is false." }),
  })
  .openapi("PublicProfile");

const activityItemSchema = z
  .object({
    type: z.enum(["like", "repost", "daily"]),
    key: coupletKeySchema.optional().openapi({ description: "The couplet, for a like or a repost." }),
    date: z.string().optional().openapi({ example: "2026-06-01", description: "The Tehran day, for a daily result." }),
    tries: z.number().int().optional(),
    at: z.iso.datetime(),
  })
  .openapi("ActivityItem");
const activitySchema = z
  .object({ items: z.array(activityItemSchema), nextCursor: z.string().nullable().openapi({ description: "Pass as `cursor` for the next page; null on the last page." }) })
  .openapi("Activity");

const foundSchema = shortPersonSchema.extend({ canPlay: canPlaySchema, friendship: friendshipSchema, isFriend: z.boolean() }).openapi("FoundPerson");
const searchSchema = z.object({ items: z.array(foundSchema).max(SEARCH_MAX_RESULTS) }).openapi("UserSearch");

/** Escapes `\`, `%` and `_` so the text matches itself in a LIKE pattern (`_` is a valid username character). */
const likeEscape = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

export function peopleRoutes(deps: Deps) {
  const app = newRouter();
  const { db } = deps;
  const searchLimiter = createRateLimiter(60, 60_000, deps.now);

  // Registered before the profile route, so "search" is never taken for a username (it is a reserved name).
  app.openapi(
    createRoute({
      method: "get",
      path: "/v1/users/search",
      tags: ["friends"],
      summary: "Find people by the start of their username",
      description: `Case-insensitive prefix match on the username, at least ${SEARCH_MIN} characters, up to ${SEARCH_MAX_RESULTS} results in alphabetical order, never including me or anyone who blocked me or whom I blocked, and never the App Review account's people (usernames starting with demo.) unless they are my friends. 60 searches a minute per user.`,
      security,
      request: { query: z.object({ q: z.string().max(100) }) },
      responses: {
        200: { description: "The people found.", content: { "application/json": { schema: searchSchema } } },
        400: errorResponse(`invalid_request: shorter than ${SEARCH_MIN} characters after trimming.`),
        401: errorResponse("Not signed in."),
        429: errorResponse("Too many searches (60 a minute per user)."),
      },
    }),
    async (c) => {
      const userId = c.get("userId");
      if (!searchLimiter.take(userId)) throw new ApiError(429, "rate_limited");
      const q = normalizeUsername(c.req.valid("query").q);
      if ([...q].length < SEARCH_MIN) throw new ApiError(400, "invalid_request");
      const rows = await db
        .select({
          username: users.username,
          displayName: users.displayName,
          avatar: users.avatar,
          isHouse: users.isHouse,
          friendship: friendshipSql(userId, users.id),
        })
        .from(users)
        .where(
          and(
            sql`${users.username} like ${`${likeEscape(q)}%`}`,
            sql`(${users.username} not like ${`${DEMO_PREFIX}%`} or ${friendshipSql(userId, users.id)} = 'friends')`, // the review account's people only show to its owner, who is their friend
            ne(users.id, userId),
            notBlockedWith(userId, users.id),
          ),
        )
        .orderBy(asc(users.username))
        .limit(SEARCH_MAX_RESULTS);
      return c.json(
        { items: rows.map((r) => ({ username: r.username!, displayName: r.displayName, avatar: r.avatar, canPlay: canPlay(r), friendship: r.friendship, isFriend: r.friendship === "friends" })) },
        200,
      );
    },
  );

  app.openapi(
    createRoute({
      method: "get",
      path: "/v1/users/{username}",
      tags: ["friends"],
      summary: "A person's public profile",
      description:
        "Name, avatar, how many friends they have, whether we are friends or a request is open (`friendship`), whether their page is `public` or `private`, whether I follow them and may, and their badges. " +
        "Their league tier and points this week are given only to a friend, to themselves and when they allow the global leaderboard. There are no follower counts.",
      security,
      request: { params: z.object({ username: usernameSchema }) },
      responses: {
        200: { description: "The profile.", content: { "application/json": { schema: profileSchema } } },
        400: errorResponse("Bad request."),
        401: errorResponse("Not signed in."),
        404: errorResponse("No user with that username, or one of us blocked the other."),
      },
    }),
    async (c) => {
      const me = c.get("userId");
      const person = await findByUsername(db, c.req.valid("param").username);
      if (!person || (await isBlocked(db, me, person.id))) throw new ApiError(404, "not_found");
      const week = weekOf(deps.now());
      const [friendship, [privacy], [count], league, mayWrite] = await Promise.all([
        friendshipOf(db, me, person.id),
        db.select({ inGlobal: privacySettings.inGlobalLeaderboard }).from(privacySettings).where(eq(privacySettings.userId, person.id)),
        db
          .select({ n: sql<number>`count(*)::int` })
          .from(friendships)
          .where(or(eq(friendships.userLow, person.id), eq(friendships.userHigh, person.id))),
        leagueOf(db, person.id, week),
        canMessage(db, me, person.id),
      ]);
      // Tier and points follow one rule: a friend, yourself, or someone who allows the global leaderboard.
      const sharesPoints = friendship === "friends" || person.id === me || privacy?.inGlobal === true;
      const relation = person.id === me ? "self" : friendship === "friends" ? "friend" : "other";
      const canSeeActivity = relation !== "other" || person.visibility === "public";
      const [followRow] = await db.select({ at: follows.createdAt }).from(follows).where(and(eq(follows.followerId, me), eq(follows.followeeId, person.id)));
      return c.json(
        {
          username: person.username!,
          displayName: person.displayName,
          avatar: person.avatar,
          friendsCount: person.isHouse ? 0 : count!.n, // «یه بیت» is everyone's friend, so its count says nothing
          friendship,
          isFriend: friendship === "friends",
          canMessage: mayWrite,
          league: league && sharesPoints ? { tier: league.tier } : null,
          weekPoints: sharesPoints ? await weekPointsOf(db, person.id, week) : null,
          visibility: person.visibility,
          following: followRow !== undefined,
          canFollow: mayFollow(person.visibility, relation),
          canSeeActivity,
          badges: canSeeActivity ? await badgesOf(db, person.id) : [],
        },
        200,
      );
    },
  );

  const KIND_SETTING = { reactions: "reactionsVisibility", daily: "dailyVisibility" } as const;
  app.openapi(
    createRoute({
      method: "get",
      path: "/v1/users/{username}/activity",
      tags: ["friends"],
      summary: "What a person shows on their page: their likes and reposts, or their solved daily puzzles",
      description:
        `Newest first, ${PAGE_SIZE} a page. \`kind=reactions\` is their likes and reposts (their \`reactionsAudience\`), \`kind=daily\` the daily puzzles they solved (\`dailyAudience\`). ` +
        "`everyone` shows it to anyone while their page is public and to friends only while it is private; `me` shows it to nobody else; I always see my own.",
      security,
      request: { params: z.object({ username: usernameSchema }), query: z.object({ kind: z.enum(["reactions", "daily"]), cursor: cursorSchema.optional() }) },
      responses: {
        200: { description: "A page of items.", content: { "application/json": { schema: activitySchema } } },
        400: errorResponse("A malformed cursor or kind."),
        401: errorResponse("Not signed in."),
        403: errorResponse("private: they do not show this to me."),
        404: errorResponse("No user with that username, or one of us blocked the other."),
      },
    }),
    async (c) => {
      const me = c.get("userId");
      const { kind, cursor: given } = c.req.valid("query");
      const person = await findByUsername(db, c.req.valid("param").username);
      if (!person || (await isBlocked(db, me, person.id))) throw new ApiError(404, "not_found");
      const [stored] = await db.select().from(privacySettings).where(eq(privacySettings.userId, person.id));
      const audience = stored?.[KIND_SETTING[kind]] ?? AUDIENCE_DEFAULTS[kind === "reactions" ? "reactions" : "daily"];
      const relation = person.id === me ? "self" : (await friendshipOf(db, me, person.id)) === "friends" ? "friend" : "other";
      if (!allows(audience, person.visibility, relation)) throw new ApiError(403, "private");
      const query = { viewer: me, authors: (u: SQLWrapper) => sql`${u} = ${person.id}`, cursor: given ? parseCursor(given)! : null };
      const rows: ActivityRow[] = await (kind === "reactions" ? reactionRows(db, query) : dailyRows(db, query)).orderBy(sql`happened_at desc, tie desc`).limit(PAGE_SIZE + 1);
      return c.json({ items: rows.slice(0, PAGE_SIZE).map(itemOf), nextCursor: nextCursorOf(rows, PAGE_SIZE) }, 200);
    },
  );

  return app;
}
