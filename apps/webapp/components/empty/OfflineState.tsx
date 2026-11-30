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
