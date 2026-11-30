import { createRoute, z } from "@hono/zod-openapi";
import { and, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { bodyLimit } from "hono/body-limit";
import { identities, users } from "../db/schema.js";
import type { Deps } from "../deps.js";
import { ApiError, errorResponse } from "../errors.js";
import { canPlay, canPlaySchema, friendshipSchema, friendshipSql, shortPersonSchema } from "../people.js";
import { createRateLimiter } from "../rateLimit.js";
import { newRouter } from "../router.js";
import { visibilitySchema } from "../schemas.js";
import { notBlockedWith } from "../social.js";

const security = [{ bearerAuth: [] }];
const MAX_HASHES = 1000;
const CALLS_PER_HOUR = 5;
const MAX_BODY = 80 * 1024; // 1000 hashes of 64 digits, their quotes and commas, with room to spare

const requestSchema = z.strictObject({
  hashes: z.array(z.string().regex(/^[0-9a-f]{64}$/)).max(MAX_HASHES).openapi({
    description: "SHA-256 of each contact's email as 64 lower-case hex digits: the address trimmed and lower-cased first (dots and plus parts kept).",
  }),
});
const contactPersonSchema = shortPersonSchema
  .extend({
    canPlay: canPlaySchema,
    friendship: friendshipSchema,
    isFriend: z.boolean(),
    visibility: visibilitySchema,
    following: z.boolean().openapi({ description: "I follow them." }),
    hashes: z.array(z.string()).openapi({ description: "The hashes of this request that matched this person, sorted: the request's own input echoed back, so the phone can tell which contacts matched. Never stored." }),
  })
  .openapi("ContactPerson");
const responseSchema = z.object({ items: z.array(contactPersonSchema) }).openapi("ContactMatches");

export function contactRoutes(deps: Deps) {
  const app = newRouter();
  const { db } = deps;
  const limiter = createRateLimiter(CALLS_PER_HOUR, 60 * 60_000, deps.now);

  app.use("/v1/people/contacts", bodyLimit({ maxSize: MAX_BODY, onError: (c) => c.json({ error: "payload_too_large" as const }, 413) }));
  app.openapi(
    createRoute({
      method: "post",
      path: "/v1/people/contacts",
      tags: ["friends"],
      summary: "Find people from the emails in my contacts",
      description:
        `The phone sends the SHA-256 of each contact's email (up to ${MAX_HASHES} a call, ${CALLS_PER_HOUR} calls an hour per user). The server compares them with the hashes of the verified emails of accounts and answers the people found, never an email. ` +
        "Only accounts with `findableByEmail` on and a username are matched, never me, the house account, anyone blocked either way, or an Apple private relay address (no hash is ever kept for one). " +
        "Nothing sent is stored or logged.",
      security,
      request: { body: { content: { "application/json": { schema: requestSchema } }, required: true } },
      responses: {
        200: { description: "The people found.", content: { "application/json": { schema: responseSchema } } },
        400: errorResponse("invalid_request: a hash that is not 64 lower-case hex digits, or more than 1000."),
        401: errorResponse("Not signed in."),
        413: errorResponse("payload_too_large: body over 80 KB."),
        429: errorResponse("rate_limited: more than 5 calls in the last hour."),
      },
    }),
    async (c) => {
      const me = c.get("userId");
      const hashes = [...new Set(c.req.valid("json").hashes)];
      if (!limiter.take(me)) throw new ApiError(429, "rate_limited");
      if (hashes.length === 0) return c.json({ items: [] }, 200);
      const rows = await db
        .selectDistinct({
          username: users.username,
          displayName: users.displayName,
          avatar: users.avatar,
          isHouse: users.isHouse,
          visibility: users.visibility,
          friendship: friendshipSql(me, users.id),
          matched: identities.emailSha256,
          following: sql<boolean>`exists (select 1 from follows fo where fo.follower_id = ${me} and fo.followee_id = ${users.id})`,
        })
        .from(identities)
        .innerJoin(users, eq(users.id, identities.userId))
        .where(
          and(
            inArray(identities.emailSha256, hashes),
            isNotNull(users.username),
            eq(users.isHouse, false),
            ne(users.id, me),
            notBlockedWith(me, users.id),
            sql`coalesce((select p.findable_by_email from privacy_settings p where p.user_id = ${users.id}), true)`,
          ),
        )
        .orderBy(users.username);
      const people = new Map<string, { row: (typeof rows)[number]; matched: string[] }>();
      for (const row of rows) {
        const entry = people.get(row.username!) ?? { row, matched: [] };
        if (row.matched) entry.matched.push(row.matched);
        people.set(row.username!, entry);
      }
      return c.json(
        {
          items: [...people.values()].map(({ row: r, matched }) => ({
            username: r.username!,
            displayName: r.displayName,
            avatar: r.avatar,
            canPlay: canPlay(r),
            friendship: r.friendship,
            isFriend: r.friendship === "friends",
            visibility: r.visibility,
            following: r.following,
            hashes: matched.sort(),
          })),
        },
        200,
      );
    },
  );

  return app;
}
