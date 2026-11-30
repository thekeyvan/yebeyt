"use client";

import type { Services } from "../../lib/account/services";
import { useStore } from "../../lib/library/browser";
import { EmptyState } from "../empty/EmptyState";
import { GuestInboxArt } from "../empty/art";
import { SignInButtons } from "./SignInButtons";

/** True when a guest has said «بعداً» to the gate and not signed in since: the screen shows `GuestCard` instead of waiting for an account that is not coming. */
export function useDeclined(services: Services): boolean {
  const declined = useStore(services.account)?.declined ?? false;
  const guest = useStore(services.session)?.status === "guest";
  return declined && guest;
}

/** What a screen of the friends and messages says to a guest (the board EmptyInboxGuest): why, the two sign-in buttons, and «فعلاً نه» to the home. */
export function GuestCard({ services, title = "پیام‌ها مال دوستاست", message = "برای بیت فرستادن، مشاعره و دیوان مشترک یه حساب لازمه. هر چی تا الان جمع کردی، می‌مونه." }: { services: Services; title?: string; message?: string }) {
  return (
    <div data-testid="guest-card">
      <EmptyState
        className="pt-6"
        picture={<GuestInboxArt />}
        title={title}
        message={message}
        extra={
          <div className="flex w-full max-w-sm flex-col gap-2.5 pt-1">
            <SignInButtons account={services.account} onOutcome={(outcome) => void services.account.afterGate(outcome)} />
          </div>
        }
        link={{ label: "فعلاً نه", href: "/" }}
      />
    </div>
  );
}
