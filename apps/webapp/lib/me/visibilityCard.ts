import { readJSON, writeJSON, type KeyValueStorage } from "../reader/store";
import type { User } from "../account/api";

/** Whose «صفحه‌ت می‌تونه عمومی باشه» card has been answered in this browser (they opened the privacy screen, closed the card, or chose a page in onboarding). */
export const visibilityCardSeenKey = "me.visibilityCard.seen";

const seen = (storage: KeyValueStorage): string[] => {
  const saved = readJSON(storage, visibilityCardSeenKey);
  return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
};

export const isSeen = (storage: KeyValueStorage, userId: string): boolean => seen(storage).includes(userId);

export function markSeen(storage: KeyValueStorage, userId: string): void {
  const ids = seen(storage);
  if (!ids.includes(userId)) writeJSON(storage, visibilityCardSeenKey, [...ids, userId]);
}

/** The card shows once for an account whose page is private and who was never asked (an account made before public pages; a new one chooses in onboarding). */
export const showsVisibilityCard = (storage: KeyValueStorage, user: Pick<User, "id" | "visibility"> | undefined): boolean => user?.visibility === "private" && !isSeen(storage, user.id);
