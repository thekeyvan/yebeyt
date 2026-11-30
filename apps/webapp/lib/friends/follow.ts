import { ApiError } from "../account/api";
import { friendToast } from "./friendship";
import type { PersonSuggestion } from "./models";

/** The words of following (the owner's copy on the boards `PersonPublic`, `PeopleStart` and the feed of `EmptyHomeFriends`; Friends/FollowCopy.swift). */
export const followCopy = {
  follow: "دنبال کن",
  following: "دنبالش می‌کنی",
  privatePage: "صفحه‌ش خصوصیه؛ دوستی بخواه.",
} as const;

export const followTitle = (following: boolean): string => (following ? followCopy.following : followCopy.follow);

/** The line under a suggested person: why they are suggested. */
export const whyLine = (why: PersonSuggestion["why"]): string => ({ taste: "شاعرهای محبوبتون یکیه", league: "توی لیگ تو هست", friends: "دوست دوستاته" })[why];

/** The page is private (a follow answers 409, what it shows 403, both with the code `private`). */
export const isPrivateRefusal = (error: unknown): boolean => error instanceof ApiError && error.code === "private";

/** The line a failed follow shows as a message. */
export const followToast = (error: unknown): string => (isPrivateRefusal(error) ? followCopy.privatePage : friendToast(error));
