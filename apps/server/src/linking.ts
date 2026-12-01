import { and, eq } from "drizzle-orm";
import type { VerifiedIdentity } from "./auth/providers.js";
import { emailSha256 } from "./contacts.js";
import type { Db } from "./db/index.js";
import { isUniqueViolation } from "./db/index.js";
import { identities, users } from "./db/schema.js";
import { mergeEmptyAccount } from "./mergeAccounts.js";
import type { Provider } from "./users.js";

export type LinkResult =
  | { kind: "linked"; userId: string }
  /** The identity's account was empty too and moved into mine, or mine was empty and moved into theirs (`userId` is then theirs). */
  | { kind: "switched"; userId: string }
  | { kind: "in_use"; username: string | null }
  | { kind: "provider_taken" };

const find = async (db: Db, provider: Provider, subject: string) =>
  (await db.select().from(identities).where(and(eq(identities.provider, provider), eq(identities.subject, subject))))[0];

const usernameOf = async (db: Db, id: string) => (await db.select({ username: users.username }).from(users).where(eq(users.id, id)))[0]?.username ?? null;

/**
 * Adds a verified sign-in to the account `me`, as the person asked (never by guessing from an email).
 * - Already mine: nothing changes. I already have a sign-in of that provider with another id: `provider_taken`.
 * - Unknown: it joins me, with its email, the linkable flag, the hash and Apple's sealed token as `upsertUser` stores them.
 * - Another account's: when that account is empty (no username, only the guest carry-over) it moves into mine
 *   (`mergeEmptyAccount`); when mine is empty and theirs has a username, mine moves into theirs (`switched`); when
 *   both have usernames, or a merge's rules refuse (data beyond the carry-over, a provider both have), `in_use`
 *   with their username and nothing changes.
 */
export async function linkIdentity(db: Db, me: string, provider: Provider, identity: VerifiedIdentity, sealed: string | null): Promise<LinkResult> {
  let existing = await find(db, provider, identity.subject);
  if (existing?.userId === me) return { kind: "linked", userId: me };
  const [mine] = await db.select({ id: identities.id }).from(identities).where(and(eq(identities.userId, me), eq(identities.provider, provider)));
  if (mine) return { kind: "provider_taken" };

  if (!existing) {
    try {
      await db.insert(identities).values({
        userId: me,
        provider,
        subject: identity.subject,
        appleRefreshToken: sealed,
        email: identity.email,
        emailLinkable: identity.emailLinkable,
        emailSha256: emailSha256(identity.email),
      });
      return { kind: "linked", userId: me };
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
      existing = await find(db, provider, identity.subject); // someone linked it a moment ago: judge it as theirs
      if (!existing) throw e;
      if (existing.userId === me) return { kind: "linked", userId: me };
    }
  }

  const other = existing.userId;
  const [mineName, theirName] = [await usernameOf(db, me), await usernameOf(db, other)];
  if (theirName === null) {
    const joined = await mergeEmptyAccount(db, existing.id, other, me, { emptyTarget: true });
    return joined === me ? { kind: "linked", userId: me } : { kind: "in_use", username: null };
  }
  if (mineName === null) {
    const [first] = await db.select({ id: identities.id }).from(identities).where(eq(identities.userId, me)).orderBy(identities.createdAt).limit(1);
    // `mergeEmptyAccount` is told one of the identities that move (it moves them all): mine.
    if (first && (await mergeEmptyAccount(db, first.id, me, other)) === other) return { kind: "switched", userId: other };
  }
  return { kind: "in_use", username: theirName };
}
