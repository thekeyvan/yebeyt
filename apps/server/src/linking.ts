import { and, eq } from "drizzle-orm";
import type { VerifiedIdentity } from "./auth/providers.js";
import { ApiError } from "./errors.js";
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
  const result = await link(db, me, provider, identity, sealed);
  // An Apple identity that is mine keeps its sealed refresh token (replacing an older one, as sign-in does), so unlinking and deleting the account can revoke it.
  if (sealed && result.kind !== "in_use" && result.kind !== "provider_taken") {
    await db.update(identities).set({ appleRefreshToken: sealed }).where(and(eq(identities.provider, provider), eq(identities.subject, identity.subject)));
  }
  return result;
}

type Step = LinkResult | { kind: "theirs"; identityId: string; other: string };

/** One transaction under a lock on my user row, so two parallel links of one provider take turns: the second sees the first. */
const add = (db: Db, me: string, provider: Provider, identity: VerifiedIdentity, sealed: string | null) =>
  db.transaction(async (tx): Promise<Step> => {
    const [self] = await tx.select({ id: users.id }).from(users).where(eq(users.id, me)).for("update");
    if (!self) throw new ApiError(401, "unauthorized"); // merged away while this request ran
    const existing = await find(tx, provider, identity.subject);
    if (existing?.userId === me) return { kind: "linked", userId: me };
    const [mine] = await tx.select({ id: identities.id }).from(identities).where(and(eq(identities.userId, me), eq(identities.provider, provider)));
    if (mine) return { kind: "provider_taken" };
    if (existing) return { kind: "theirs", identityId: existing.id, other: existing.userId };
    await tx.insert(identities).values({
      userId: me,
      provider,
      subject: identity.subject,
      appleRefreshToken: sealed,
      email: identity.email,
      emailLinkable: identity.emailLinkable,
      emailSha256: emailSha256(identity.email),
    });
    return { kind: "linked", userId: me };
  });

async function link(db: Db, me: string, provider: Provider, identity: VerifiedIdentity, sealed: string | null): Promise<LinkResult> {
  let step: Step;
  try {
    step = await add(db, me, provider, identity, sealed);
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
    step = await add(db, me, provider, identity, sealed); // someone linked it a moment ago: judge it as theirs
  }
  if (step.kind !== "theirs") return step;
  const { identityId, other } = step;
  const [mineName, theirName] = [await usernameOf(db, me), await usernameOf(db, other)];
  if (theirName === null) {
    const joined = await mergeEmptyAccount(db, identityId, other, me, { emptyTarget: true });
    return joined === me ? { kind: "linked", userId: me } : { kind: "in_use", username: null };
  }
  if (mineName === null) {
    const [first] = await db.select({ id: identities.id }).from(identities).where(eq(identities.userId, me)).orderBy(identities.createdAt).limit(1);
    // `mergeEmptyAccount` is told one of the identities that move (it moves them all): mine.
    if (first && (await mergeEmptyAccount(db, first.id, me, other)) === other) return { kind: "switched", userId: other };
  }
  return { kind: "in_use", username: theirName };
}
