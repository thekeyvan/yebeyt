"use client";

import { EmptyState } from "./EmptyState";
import { OfflineArt, icons } from "./art";

/** «<what> بدون اینترنت نمیان. وصل که بشی «دوباره» رو بزن.» */
export const offlineLine = (what: string, comes = "نمیان"): string => `${what} بدون اینترنت ${comes}. وصل که بشی «دوباره» رو بزن.`;

/**
 * What a screen that needs the server says when it didn't come (board `EmptyOffline`): «اینترنت نیست» with «دوباره» and what still works without it.
 * The server's own lines stay for toasts.
 */
export function OfflineState({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div data-testid="offline-state">
      <EmptyState
        className="pt-6"
        picture={<OfflineArt />}
        title="اینترنت نیست"
        message={message}
        action={{ label: "دوباره", icon: icons.refresh, onClick: retry }}
        chips={{
          title: "بدون اینترنت هم می‌شه",
          items: [
            { label: "خوندن", color: "#2F35F5", href: "/explore" },
            { label: "بازی‌های تکی", color: "#FFB703", href: "/games" },
            { label: "دیوانت", color: "#FF3D8B", href: "/me/divan" },
          ],
        }}
      />
    </div>
  );
}

/**
 * A failed load of a screen that needs the server: «اینترنت نیست» when the connection or the server failed (`phase.offline`), else the refusal's own line
 * («فقط با دوستات می‌شه دیوان مشترک داشت») with «دوباره».
 */
export function LoadFailed({ phase, offlineMessage, retry }: { phase: { message: string; offline: boolean }; offlineMessage: string; retry: () => void }) {
  if (phase.offline) return <OfflineState message={offlineMessage} retry={retry} />;
  return (
    <div data-testid="load-failed" className="flex flex-col items-center gap-2.5 pt-10">
      <p className="text-center text-sm text-muted">{phase.message}</p>
      <button type="button" onClick={retry} className="text-sm font-bold text-lapis">
        دوباره
      </button>
    </div>
  );
}
