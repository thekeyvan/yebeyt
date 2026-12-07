import { importPKCS8 } from "jose";
import { z } from "zod";

export class ConfigError extends Error {}

const list = z
  .string()
  .transform((s) => s.split(",").map((v) => v.trim()).filter(Boolean))
  .pipe(z.array(z.string()).min(1, "needs at least one value"));

/** A list that may be left out: no value is the empty list. */
const optionalList = z
  .string()
  .optional()
  .transform((s) => (s ?? "").split(",").map((v) => v.trim()).filter(Boolean));

/** A variable that may be left out; an empty value is the same as none. */
const emptyIsUnset = <T extends z.ZodType>(type: T) => z.preprocess((v) => (v === "" ? undefined : v), type.optional());

const schema = z.object({
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "must be a postgres:// URL"),
  JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
  APPLE_BUNDLE_IDS: list,
  APPLE_REDIRECT_URIS: optionalList,
  APPLE_TEAM_ID: z.string().min(1),
  APPLE_KEY_ID: z.string().min(1),
  APPLE_PRIVATE_KEY: z
    .string()
    .transform((s) => s.replace(/\\n/g, "\n"))
    .pipe(z.string().includes("PRIVATE KEY", "must be a PEM private key")),
  GOOGLE_CLIENT_IDS: list,
  ADMIN_TOKEN: z.string().min(16, "must be at least 16 characters"),
  APNS_KEY: z.string().optional(),
  APNS_KEY_ID: z.string().optional(),
  APNS_TEAM_ID: z.string().optional(),
  UMAMI_URL: z.string().optional(),
  UMAMI_IOS_WEBSITE_ID: z.string().optional(),
  REVIEW_PASSWORD: emptyIsUnset(z.string().min(16, "must be at least 16 characters").max(128)),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
});

export type Config = {
  databaseUrl: string;
  jwtSecret: string;
  appleBundleIds: string[];
  /** The return URLs of Sign in with Apple JS that a web client may name (the web app's `/auth/apple`); none until one is set. */
  appleRedirectUris: string[];
  appleTeamId: string;
  appleKeyId: string;
  applePrivateKey: string;
  googleClientIds: string[];
  adminToken: string;
  /** The key for pushes to phones (APNs); null unless all three of `APNS_KEY`, `APNS_KEY_ID` and `APNS_TEAM_ID` are set, and then nothing is sent. */
  apns: { key: string; keyId: string; teamId: string } | null;
  /** Where our Umami listens (Railway's private network) and the ids of the apps' websites in it (see routes/stats.ts); empty when not set, and then nothing is counted. */
  umamiUrl: string;
  umamiIosWebsiteId: string;
  /** The password of the two testers of App Review (`demo.apple`, `demo.google`, src/reviewAccount.ts); null without `REVIEW_PASSWORD`, and then they cannot sign in. */
  reviewPassword: string | null;
  port: number;
};

/** Reads and checks the environment, including that the Apple key really is an ES256 key. The error names the variables, never their values. */
export async function loadConfig(env: Record<string, string | undefined>): Promise<Config> {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${String(i.path[0])}: ${i.message}`);
    throw new ConfigError(`Invalid configuration:\n${lines.join("\n")}`);
  }
  const e = parsed.data;
  try {
    await importPKCS8(e.APPLE_PRIVATE_KEY, "ES256");
  } catch {
    throw new ConfigError("Invalid configuration:\n  APPLE_PRIVATE_KEY: must be a PKCS#8 PEM of an ES256 (P-256) key, the contents of the .p8 file");
  }
  const apns = { key: (e.APNS_KEY ?? "").replace(/\\n/g, "\n").trim(), keyId: (e.APNS_KEY_ID ?? "").trim(), teamId: (e.APNS_TEAM_ID ?? "").trim() };
  return {
    databaseUrl: e.DATABASE_URL,
    jwtSecret: e.JWT_SECRET,
    appleBundleIds: e.APPLE_BUNDLE_IDS,
    appleRedirectUris: e.APPLE_REDIRECT_URIS,
    appleTeamId: e.APPLE_TEAM_ID,
    appleKeyId: e.APPLE_KEY_ID,
    applePrivateKey: e.APPLE_PRIVATE_KEY,
    googleClientIds: e.GOOGLE_CLIENT_IDS,
    adminToken: e.ADMIN_TOKEN,
    apns: apns.key && apns.keyId && apns.teamId ? apns : null,
    umamiUrl: (e.UMAMI_URL ?? "").trim().replace(/\/$/, ""),
    umamiIosWebsiteId: (e.UMAMI_IOS_WEBSITE_ID ?? "").trim(),
    reviewPassword: e.REVIEW_PASSWORD ?? null,
    port: e.PORT,
  };
}
