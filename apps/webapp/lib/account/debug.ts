import { devPagesEnabled } from "../dev";
import type { ProviderSignIn } from "./accountModel";

/**
 * What a debug sign-in is made as (see `debugAnswer` in `lib/api/stub.ts`). `providerName` is the name the provider shares (it only fills the name field);
 * `displayName` is one the account already has; `email` is niloofar@example.com unless given (null: an account with none); `visibility` is the page (public for an account that has a username, private for a new one, unless given).
 */
export type DebugAccount = { id?: string; username?: string | null; displayName?: string | null; providerName?: string; provider?: "apple" | "google"; syncFails?: boolean; email?: string | null; visibility?: "public" | "private" };

/** base64url of the spec as UTF-8 (a name may be Persian). */
const encode = (spec: DebugAccount): string => `debug-${btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(spec)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;

/** The fake provider credential of the debug sign-in: the phone's `-beytSignedIn 1`, but through the real sign-in (the cookies, the carry-over, the gate's waiting action). */
export function debugCredential(spec: DebugAccount, redirectUri: string): ProviderSignIn {
  const name = spec.providerName;
  return spec.provider === "google"
    ? { credential: { provider: "google", idToken: encode(spec) }, name }
    : { credential: { provider: "apple", identityToken: encode(spec), nonce: "debug", redirectUri }, name };
}

/** The header that tells the debug server which sign-in methods the account starts with (`sessionStorage.beytIdentities = "apple|google|both"`, the phone's `-beytIdentities`): only in a debug build. */
export const identitiesHeader = "x-beyt-identities";

/** The header that makes the debug server refuse every link with «identity_in_use» for `sara.ghazal` (`sessionStorage.beytLinkConflict = "1"`, the phone's `-beytLinkConflict 1`). */
export const linkConflictHeader = "x-beyt-link-conflict";

/** The two headers from the page's sessionStorage, in a debug build only; sent with the calls that list, link and unlink sign-ins. */
export function linkingDebugHeaders(): Record<string, string> {
  try {
    if (!devPagesEnabled()) return {};
    const identities = sessionStorage.getItem("beytIdentities");
    return {
      ...(identities === "apple" || identities === "google" || identities === "both" ? { [identitiesHeader]: identities } : {}),
      ...(sessionStorage.getItem("beytLinkConflict") === "1" ? { [linkConflictHeader]: "1" } : {}),
    };
  } catch {
    return {};
  }
}
