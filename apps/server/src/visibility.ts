import { and, eq, notInArray, or, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import type { Db } from "./db/index.js";
import { follows, friendships, users } from "./db/schema.js";

export type Visibility = "public" | "private";
export type Audience = "everyone" | "friends" | "me";

/** What a person's three audience settings are before they stored any: friends only (privacy by default); going public does not change them. */
export const AUDIENCE_DEFAULTS = { kept: "friends", reactions: "friends", daily: "friends" } as const satisfies Record<string, Audience>;

const COLUMN = { kept: "kept_visibility", reactions: "reactions_visibility", daily: "daily_visibility" } as const;

/** True when `a` and `b` are friends, as a condition of a SQL query. */
const friendsSql = (a: SQLWrapper, b: SQLWrapper): SQL =>
  sql`exists (select 1 from friendships f where (f.user_low = ${a} and f.user_high = ${b}) or (f.user_low = ${b} and f.user_high = ${a}))`;

/**
 * A condition: `viewer` may see what the user in `author` shares under this setting. The viewer is always allowed their own;
 * `me` shows it to nobody else, `friends` to friends, `everyone` to friends and (while the page is public) to anyone.
 * So a private page treats `everyone` as `friends`. The one place the rule lives, for the profile, the activity and the feed.
 */
export const mayShare = (viewer: SQLWrapper, author: SQLWrapper, setting: keyof typeof COLUMN): SQL => sql`(
  ${author} = ${viewer} or exists (
    select 1 from users au where au.id = ${author} and (
      case coalesce((select p.${sql.raw(COLUMN[setting])} from privacy_settings p where p.user_id = au.id), ${AUDIENCE_DEFAULTS[setting]})
        when 'me' then false
        when 'everyone' then au.visibility = 'public' or ${friendsSql(viewer, author)}
        else ${friendsSql(viewer, author)} end)))`;

/** The same rule for one profile, in code: may a viewer who is `self`, a friend or neither see a setting of a page with this visibility? */
export function allows(audience: Audience, visibility: Visibility, relation: "self" | "friend" | "other"): boolean {
  if (relation === "self") return true;
  if (audience === "me") return false;
  if (relation === "friend") return true;
  return audience === "everyone" && visibility === "public";
}

/** Whether the viewer may follow a page: not their own, and public (a friend may be followed on a private page too). */
export const mayFollow = (visibility: Visibility, relation: "self" | "friend" | "other"): boolean => relation !== "self" && (visibility === "public" || relation === "friend");

/** Sets the visibility. Going private removes every follow of the page by someone who is not a friend (a row-lock first, so a follow in the same moment waits and then sees the new value). */
export async function setVisibility(db: Db, userId: string, visibility: Visibility): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.update(users).set({ visibility }).where(eq(users.id, userId));
    if (visibility === "private") await removeStrangerFollows(tx, userId);
  });
}

/** Deletes the follows of a page by people who are not its friends, when the page is private (called when it turns private and when a friendship ends). */
export async function removeStrangerFollows(tx: Db, userId: string): Promise<void> {
  const friendOf = tx
    .select({ id: sql<string>`case when ${friendships.userLow} = ${userId} then ${friendships.userHigh} else ${friendships.userLow} end` })
    .from(friendships)
    .where(or(eq(friendships.userLow, userId), eq(friendships.userHigh, userId)));
  await tx.delete(follows).where(and(eq(follows.followeeId, userId), notInArray(follows.followerId, friendOf), sql`exists (select 1 from users where id = ${userId} and visibility = 'private')`));
}

/** Deletes the follows between two people, in both directions. */
export async function removeFollowsBetween(tx: Db, a: string, b: string): Promise<void> {
  await tx.delete(follows).where(or(and(eq(follows.followerId, a), eq(follows.followeeId, b)), and(eq(follows.followerId, b), eq(follows.followeeId, a))));
}
