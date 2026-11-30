"use client";

import Link from "next/link";
import type { Services } from "../../lib/account/services";
import { useStore } from "../../lib/library/browser";
import { SignInButtons } from "./SignInButtons";

/** True when a guest has said «بعداً» to the gate and not signed in since: the screen shows `GuestCard` instead of waiting for an account that is not coming. */
export function useDeclined(services: Services): boolean {
  const declined = useStore(services.account)?.declined ?? false;
  const guest = useStore(services.session)?.status === "guest";
  return declined && guest;
}

/** What a screen of the friends and messages says to a guest who turned the gate down (the board EmptyInboxGuest): why, the two sign-in buttons, and «فعلاً نه» to the home. */
export function GuestCard({ services, title = "پیام‌ها مال دوستاست", message = "برای بیت فرستادن، مشاعره و دیوان مشترک یه حساب لازمه. هر چی تا الان جمع کردی، می‌مونه." }: { services: Services; title?: string; message?: string }) {
  return (
    <div data-testid="guest-card" className="flex flex-col items-center gap-3 px-7 pt-12 text-center">
      <h2 className="font-title text-[26px] leading-[1.4] text-ink">{title}</h2>
      <p className="text-[15px] leading-[1.8] text-muted">{message}</p>
      <div className="flex w-full max-w-sm flex-col gap-2.5">
        <SignInButtons account={services.account} onOutcome={(outcome) => void services.account.afterGate(outcome)} />
      </div>
      <Link href="/" data-testid="guest-not-now" className="text-sm font-bold text-muted">
        فعلاً نه
      </Link>
    </div>
  );
}
