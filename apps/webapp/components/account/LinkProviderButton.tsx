"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../lib/account/api";
import { appleRedirectUri, appleServicesId, googleClientId, webSignInSoon } from "../../lib/account/config";
import { googleName, loadGoogleIdentity } from "../../lib/account/credentials";
import { debugCredential, type DebugAccount } from "../../lib/account/debug";
import { linkingCopy, type LinkOutcome } from "../../lib/account/linking";
import { accountServices } from "../../lib/account/services";
import { devPagesEnabled } from "../../lib/dev";
import { useStore } from "../../lib/library/browser";

type Provider = "apple" | "google";

/**
 * In a build with the debug pages only: `window.beytLink({ provider, username?, id?, email? })` links as if the provider had answered (like `beytSignIn`; the fake token
 * names the account that owns the sign-in, whose `username` decides between adding it, switching to it and «identity_in_use»).
 */
export function useLinkDebug(onOutcome: (outcome: LinkOutcome) => void): void {
  useEffect(() => {
    if (!devPagesEnabled()) return;
    const { linking } = accountServices();
    const debug = window as unknown as { beytLink?: (spec: DebugAccount & { provider: Provider }) => Promise<void> };
    debug.beytLink = async (spec) => onOutcome(await linking.link(Promise.resolve(debugCredential(spec, appleRedirectUri()))));
    return () => {
      delete debug.beytLink;
    };
  });
}

/**
 * The button that links `provider` to the signed-in account: Apple's is ours (its popup opens from the press); Google Identity Services draws its own, which gives an id
 * token. Until the provider's id is set the button cannot be pressed. `onOutcome` hears how every attempt ended.
 */
export function LinkProviderButton({ provider, onOutcome, className }: { provider: Provider; onOutcome: (outcome: LinkOutcome) => void; className?: string }) {
  const { linking, appleCredentials } = accountServices();
  const busy = useStore(linking)?.busy ?? false;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>();
  const frame = useRef<HTMLDivElement>(null);
  const hear = useRef(onOutcome);
  hear.current = onOutcome;

  useEffect(() => {
    if (provider !== "apple" || !appleServicesId) return;
    appleCredentials?.prepare().then(() => setReady(true), () => setError(new ApiError(500).persianMessage));
  }, [provider, appleCredentials]);

  useEffect(() => {
    const element = frame.current;
    if (provider !== "google" || !googleClientId || !element) return;
    let current = true;
    loadGoogleIdentity().then(
      (identity) => {
        if (!current) return;
        identity.initialize({
          client_id: googleClientId!,
          callback: ({ credential }) => {
            if (credential) void linking.link(Promise.resolve({ credential: { provider: "google", idToken: credential }, name: googleName(credential) })).then((outcome) => hear.current(outcome));
          },
        });
        identity.renderButton(element, { type: "standard", theme: "outline", size: "medium", text: "continue_with", shape: "pill", locale: "fa", width: 200 });
      },
      () => current && setError(new ApiError(500).persianMessage),
    );
    return () => {
      current = false;
    };
  }, [provider, linking]);

  const press = () => appleCredentials && void linking.link(appleCredentials.signIn()).then((outcome) => hear.current(outcome));
  return (
    <div className={`flex flex-col items-end gap-1 ${className ?? ""}`}>
      {provider === "google" && googleClientId ? (
        <div ref={frame} data-testid="link-google" className={`min-h-8 ${busy ? "pointer-events-none opacity-60" : ""}`} />
      ) : (
        <button
          type="button"
          data-testid={`link-${provider}`}
          disabled={busy || (provider === "apple" ? !ready : true)}
          onClick={press}
          className="min-h-11 shrink-0 rounded-pill bg-lapis px-4 text-[13px] font-bold text-white disabled:opacity-50"
        >
          {linkingCopy.link}
        </button>
      )}
      {(provider === "apple" ? !appleServicesId : !googleClientId) && <p className="text-xs font-medium text-muted">{webSignInSoon}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-fire">
          {error}
        </p>
      )}
    </div>
  );
}
