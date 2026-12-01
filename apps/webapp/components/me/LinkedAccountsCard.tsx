"use client";

import { useEffect, useState } from "react";
import { identityRows, linkingCopy, type LinkOutcome } from "../../lib/account/linking";
import type { Services } from "../../lib/account/services";
import { feedbackPrivate } from "../../lib/feedbackPrivate";
import { useStore } from "../../lib/library/browser";
import { AppleMark, GoogleMark } from "../account/Marks";
import { LinkProviderButton, useLinkDebug } from "../account/LinkProviderButton";
import { ConfirmSheet } from "../ui/ConfirmSheet";
import { toast } from "../ui/Toast";
import { RowsCard } from "./chrome";

/** «حساب‌های وصل»: the Apple row and the Google row with their emails, «وصل کن» on the missing one and «جدا کن» on each when there are two (Me/Settings: the phone's twin). */
export function LinkedAccountsCard({ services }: { services: Services }) {
  const { linking, session } = services;
  const state = useStore(linking);
  const username = useStore(session)?.user?.username ?? null;
  const [error, setError] = useState<string>();
  const [asking, setAsking] = useState<"apple" | "google">();
  // The words stay while the sheet goes down.
  const [last, setLast] = useState<"apple" | "google">("apple");

  useEffect(() => {
    void linking.load();
  }, [linking, username]);

  const heard = (outcome: LinkOutcome) => {
    setError(undefined);
    if (outcome.kind === "failed") setError(outcome.message);
    else if (outcome.kind === "linked") toast(outcome.switched ? linkingCopy.switched(session.user?.username ?? null) : linkingCopy.linked);
  };
  useLinkDebug(heard);

  if (!state || state.status === "loading") return null;
  if (state.status === "failed") return null;
  return (
    <>
      <RowsCard title={linkingCopy.section}>
        {identityRows(state.items).map((row) => (
          <div key={row.provider} data-testid={`identity-${row.provider}`} className="flex min-h-[52px] items-center gap-2.5 py-2">
            <span className={`grid size-8 shrink-0 place-items-center rounded-full ${row.provider === "apple" ? "bg-[#000] text-white" : "border border-[#DADCE0] bg-white"}`}>{row.provider === "apple" ? <AppleMark size={16} /> : <GoogleMark size={16} />}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium text-ink">{row.name}</span>
              {row.linked ? (
                row.email && (
                  <span dir="ltr" data-testid={`identity-email-${row.provider}`} {...feedbackPrivate} className="truncate text-right text-[13px] text-muted">
                    {row.email}
                  </span>
                )
              ) : (
                <span className="text-xs text-muted">{linkingCopy.notLinked}</span>
              )}
            </span>
            {!row.linked && <LinkProviderButton provider={row.provider} onOutcome={heard} />}
            {row.canUnlink && (
              <button
                type="button"
                data-testid={`unlink-${row.provider}`}
                onClick={() => {
                  setLast(row.provider);
                  setAsking(row.provider);
                }}
                className="min-h-11 shrink-0 px-2 text-[13px] font-bold text-fire"
              >
                {linkingCopy.unlink}
              </button>
            )}
          </div>
        ))}
        {error && (
          <p role="alert" data-testid="link-error" className="py-2 text-xs font-medium text-fire">
            {error}
          </p>
        )}
      </RowsCard>
      <ConfirmSheet
        open={asking !== undefined}
        onOpenChange={(open) => !open && setAsking(undefined)}
        title={linkingCopy.unlinkTitle(last)}
        message={linkingCopy.unlinkMessage}
        confirm={linkingCopy.unlink}
        cancel="نه"
        onConfirm={async () => {
          setError(undefined);
          const failure = await linking.unlink(last);
          if (failure) setError(failure);
        }}
      />
    </>
  );
}
