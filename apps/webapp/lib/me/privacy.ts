import type { PrivacyPatch, PrivacySettings } from "../account/api";

/** The two-valued fields that older apps use (`friends|me`). The web only reads them, when a reply or a saved copy lacks the new ones, and never sends them. */
type Legacy = "keptVisibility" | "dailyVisibility";

/** What the web reads and writes: the contract's settings without the older two-valued fields (Me/Privacy/PrivacyStore.swift). */
export type Settings = Omit<PrivacySettings, Legacy>;
export type Patch = Omit<PrivacyPatch, Legacy>;
/** Who sees a thing: «همه» (while my page is public; friends only while it is private), «دوستام», «فقط خودم». */
export type Audience = Settings["keptAudience"];

/** The defaults are the board's selection (and the server's: `PRIVACY_DEFAULTS` in apps/server/src/routes/privacy.ts): everything shows to friends. */
export const defaultPrivacy: Settings = {
  keptAudience: "friends",
  dailyAudience: "friends",
  reactionsAudience: "friends",
  findableByEmail: true,
  showOnline: true,
  inGlobalLeaderboard: false,
  messagesFrom: "friends",
  gameInvitesFrom: "all",
  allowReposts: true,
};

const fields = Object.keys(defaultPrivacy) as (keyof Settings)[];

const audiences: readonly string[] = ["everyone", "friends", "me"];
const isAudienceField = (field: string): boolean => field.endsWith("Audience");

/** Whether `value` is what `field` can hold: one of the three audiences, or the same kind of value as its default. */
const fits = (field: keyof Settings, value: unknown): boolean => (isAudienceField(field) ? typeof value === "string" && audiences.includes(value) : typeof value === typeof defaultPrivacy[field]);

const recordOf = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});

/** The fields of `next` that differ from `old`: the `PrivacyPatch` of the contract (Me/Privacy/PrivacyStore.swift). */
export function makePatch(old: Settings, next: Settings): Patch {
  return Object.fromEntries(fields.filter((field) => old[field] !== next[field]).map((field) => [field, next[field]]));
}

/** The fields of `later` win where both have one. */
export const mergePatch = (earlier: Patch, later: Patch): Patch => ({ ...earlier, ...later });

/** Without the fields that still hold the value `sent` carried (a field changed again meanwhile stays). */
export function removeSent(unsent: Patch, sent: Patch): Patch {
  return Object.fromEntries(Object.entries(unsent).filter(([field, value]) => sent[field as keyof Patch] !== value));
}

export const isEmptyPatch = (patch: Patch): boolean => Object.keys(patch).length === 0;

/** The older two-valued fields of `found`, as the new ones: the divan's and the likes' (which followed the divan before) and the daily puzzle's. The new ones win where both are there. */
function fromLegacy(found: Record<string, unknown>): Record<string, unknown> {
  const { keptVisibility: kept, dailyVisibility: daily } = found;
  return {
    ...(kept === "friends" || kept === "me" ? { keptAudience: kept, reactionsAudience: kept } : {}),
    ...(daily === "friends" || daily === "me" ? { dailyAudience: daily } : {}),
    ...found,
  };
}

/** The saved form, or a server's reply, back as settings: every field, the default for what is missing or not one of the choices; the older fields stand in for the new ones that are missing. */
export function parseSettings(value: unknown): Settings {
  const found = fromLegacy(recordOf(value));
  return Object.fromEntries(fields.map((field) => [field, fits(field, found[field]) ? found[field] : defaultPrivacy[field]])) as Settings;
}

/**
 * The saved unsent changes back as a patch: only fields it knows. A change saved by an earlier version under the older names is sent under the new ones (a change to
 * the divan's setting also changed the likes' then, as the server still does for the older field); a field saved under both names keeps the new one.
 */
export function parsePatch(value: unknown): Patch {
  const found = fromLegacy(recordOf(value));
  return Object.fromEntries(fields.filter((field) => fits(field, found[field])).map((field) => [field, found[field]]));
}
