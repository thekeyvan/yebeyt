import { z } from "@hono/zod-openapi";

export const ERROR_CODES = [
  "invalid_request",
  "bad_timestamp",
  "points_too_high",
  "username_required",
  "messages_closed",
  "conflict",
  "already_uploaded",
  "divan_full",
  "invalid_token",
  "unauthorized",
  "forbidden",
  "not_found",
  "private",
  "rate_limited",
  "username_taken",
  "username_reserved",
  "username_too_short",
  "username_too_long",
  "username_bad_chars",
  "username_change_too_soon",
  "apple_revoke_failed",
  "payload_too_large",
  "unsupported_media_type",
  "busy",
  "upload_timeout",
  "internal_error",
  "unavailable",
  "bad_couplet",
  "wrong_letter",
  "already_played",
  "not_your_turn",
  "turn_over",
  "game_full",
  "game_not_active",
  "game_not_waiting",
  "not_friends",
  "identity_in_use",
  "provider_taken",
  "last_identity",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const errorSchema = z
  .object({
    error: z.enum(ERROR_CODES),
    allowedAt: z.iso.datetime().optional().openapi({ description: "With username_change_too_soon: when the next change is allowed." }),
    username: z.string().nullable().optional().openapi({ description: "With identity_in_use: the username of the account that sign-in belongs to (null when that account has no username yet but could not be merged into yours: it holds scores or friends, or has a provider you already have)." }),
  })
  .openapi("Error");

/** Thrown by handlers; the app turns it into `{ error: code }` with the status. */
export class ApiError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503,
    readonly code: ErrorCode,
    readonly extra: { allowedAt?: string; username?: string | null } = {},
  ) {
    super(code);
  }
}

/** Response entries for a route's `responses`. */
export const errorResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: errorSchema } },
});
