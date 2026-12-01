import { createHash } from "node:crypto";

/** The domain of Apple's «Hide My Email» addresses: one per app, so they say nothing about the person and are never matched. */
const RELAY_DOMAIN = "@privaterelay.appleid.com";

/** Whether an email is an Apple private relay address. */
export const isRelayEmail = (email: string | null | undefined): boolean => email?.trim().toLowerCase().endsWith(RELAY_DOMAIN) ?? false;

/**
 * The SHA-256 (hex) of an email as the phone makes it: trimmed and lower-cased, dots and plus parts kept.
 * Null for an Apple private relay address: it is never hashed, so it can never be matched.
 */
export function emailSha256(email: string | null | undefined): string | null {
  if (!email) return null;
  const normal = email.trim().toLowerCase();
  if (normal.length === 0 || isRelayEmail(normal)) return null;
  return createHash("sha256").update(normal, "utf8").digest("hex");
}
