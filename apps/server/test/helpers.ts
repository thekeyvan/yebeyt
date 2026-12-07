import { exportJWK, exportPKCS8, generateKeyPair, createLocalJWKSet, SignJWT, type JWTPayload, type JWTVerifyGetKey } from "jose";
import { createHash } from "node:crypto";
import { vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { sql } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app.js";
import type { Config } from "../src/config.js";
import type { Db } from "../src/db/index.js";
import * as schema from "../src/db/schema.js";
import type { Deps } from "../src/deps.js";
import { createDuels } from "../src/duel.js";
import { createFals } from "../src/fal.js";
import { loadGameData } from "../src/gameData.js";
import { createHub } from "../src/hub.js";
import { createHouse } from "../src/house.js";
import { createPush } from "../src/push.js";
import type { UploadBudgets } from "../src/routes/feedback.js";

export const BUNDLE_ID = "com.yebeyt.app";
export const NONCE = "test-nonce";
export const WEB_REDIRECT = "https://app.yebeyt.com/auth/apple";
export const GOOGLE_CLIENT = "web-client.apps.googleusercontent.com";

/** A signing key and the JWKS that publishes it, standing in for Apple's or Google's. */
export async function makeIssuer(kid: string) {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const keys: JWTVerifyGetKey = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid, alg: "RS256" }] });
  const sign = (claims: JWTPayload, opts: { iss: string; aud: string; exp: number; iat: number }) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid })
      .setIssuer(opts.iss)
      .setAudience(opts.aud)
      .setIssuedAt(opts.iat)
      .setExpirationTime(opts.exp)
      .sign(privateKey);
  return { keys, sign };
}

export async function testConfig(): Promise<Config> {
  const { privateKey } = await generateKeyPair("ES256", { extractable: true });
  const { privateKey: apnsKey } = await generateKeyPair("ES256", { extractable: true });
  return {
    databaseUrl: "postgres://unused",
    jwtSecret: "j".repeat(48),
    appleBundleIds: [BUNDLE_ID],
    appleTeamId: "TEAM123456",
    appleKeyId: "KEY1234567",
    applePrivateKey: await exportPKCS8(privateKey),
    appleRedirectUris: [WEB_REDIRECT],
    googleClientIds: [GOOGLE_CLIENT],
    apns: { key: await exportPKCS8(apnsKey), keyId: "APNSKEY123", teamId: "TEAM123456" },
    adminToken: "admin-token-for-tests",
    umamiUrl: "http://umami.test:8080",
    umamiIosWebsiteId: "6e4abef3-a889-48c2-b175-9fd0a420b3ef",
    reviewPassword: null,
    port: 0,
  };
}

export const nonceHash = (nonce: string) => createHash("sha256").update(nonce).digest("hex");

let sharedDb: Promise<Db> | undefined;
/** One in-process Postgres per test file, emptied between tests. */
export function testDb(): Promise<Db> {
  sharedDb ??= (async () => {
    const db = drizzle(new PGlite(), { schema });
    await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
    return db as unknown as Db;
  })();
  return sharedDb;
}

/** The statement of the migration that makes «یه بیت»: the same text the database ran when it was set up. */
export const houseSeedSql = (): string =>
  readFileSync(fileURLToPath(new URL("../drizzle/0012_lovely_zaran.sql", import.meta.url)), "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .find((s) => s.startsWith('INSERT INTO "users"'))!;

/** Empties the tables, then puts «یه بیت» back, as a fresh database has it. */
export async function resetDb(db: Db) {
  await db.execute(sql`truncate users, poet_pictures, feedback, league_groups, league_closures cascade`);
  await db.execute(sql.raw(houseSeedSql()));
}

const gameData = loadGameData();

export type Harness = Awaited<ReturnType<typeof makeHarness>>;

export async function makeHarness(uploadBudgets?: UploadBudgets) {
  const db = await testDb();
  await resetDb(db);
  const apple = await makeIssuer("apple-key");
  const google = await makeIssuer("google-key");
  const clock = { time: new Date("2026-06-01T12:00:00Z") };
  const logs: string[] = [];
  const fetchMock = vi.fn<typeof fetch>();
  const deps: Deps = {
    config: await testConfig(),
    db,
    hub: createHub(),
    data: gameData,
    now: () => clock.time,
    fetch: fetchMock,
    appleKeys: apple.keys,
    googleKeys: google.keys,
    log: (line) => logs.push(line),
    duels: undefined as never,
    fals: undefined as never,
    house: undefined as never,
    push: undefined as never,
  };
  deps.duels = createDuels(deps);
  deps.fals = createFals(deps);
  // Pushes go to this list instead of Apple; a test may make the fake answer with another status.
  const pushed: { token: string; environment: string; topic: string; jwt: string; payload: { aps: { alert: { title: string; body: string }; badge: number }; yb: Record<string, unknown> } }[] = [];
  const apns = { status: 200, reason: undefined as string | undefined };
  deps.push = createPush(deps, async (m) => {
    pushed.push({ token: m.token, environment: m.environment, topic: m.topic, jwt: m.jwt, payload: JSON.parse(m.body) });
    return { status: apns.status, reason: apns.reason };
  });
  // «یه بیت» answers when the test lets it: `flushHouse` runs the replies that were scheduled (each with the delay it was given).
  const houseTimers: { run: () => Promise<void>; ms: number }[] = [];
  deps.house = createHouse(deps, { later: (run, ms) => houseTimers.push({ run, ms }) });
  const flushHouse = async () => {
    const due = houseTimers.splice(0);
    await Promise.all(due.map((t) => t.run()));
    return due.map((t) => t.ms);
  };
  const app = createApp(deps, uploadBudgets);

  const nowSec = () => Math.floor(clock.time.getTime() / 1000);
  const appleToken = (sub: string, extra: JWTPayload = {}, opts: Partial<{ iss: string; aud: string; exp: number }> = {}) =>
    apple.sign({ sub, nonce: nonceHash(NONCE), ...extra }, { iss: "https://appleid.apple.com", aud: BUNDLE_ID, iat: nowSec(), exp: nowSec() + 600, ...opts });
  const googleToken = (sub: string, opts: Partial<{ iss: string; aud: string; exp: number }> = {}, claims: JWTPayload = {}) =>
    google.sign({ sub, ...claims }, { iss: "https://accounts.google.com", aud: GOOGLE_CLIENT, iat: nowSec(), exp: nowSec() + 600, ...opts });

  const request = (path: string, init: RequestInit & { token?: string; json?: unknown } = {}) => {
    const { token, json, ...rest } = init;
    const headers = new Headers(rest.headers);
    if (token) headers.set("authorization", `Bearer ${token}`);
    if (json !== undefined) {
      headers.set("content-type", "application/json");
      rest.body = JSON.stringify(json);
    }
    return app.request(path, { ...rest, headers });
  };

  /** Signs in with Google and returns the session. `sub` picks the user. */
  const signIn = async (sub = "google-user-1") => {
    const res = await request("/v1/auth/google", { method: "POST", json: { idToken: await googleToken(sub) } });
    if (res.status !== 200) throw new Error(`sign-in failed: ${res.status}`);
    return (await res.json()) as {
      accessToken: string;
      refreshToken: string;
      user: { id: string; username: string | null; displayName: string | null; usernameChangedAt: string | null; createdAt: string; providers: string[] };
    };
  };

  /** Signs in as a new user (named `sub`) and gives them the username `sub`. */
  const signUp = async (sub: string, extra: { displayName?: string } = {}) => {
    const session = await signIn(`g-${sub}`);
    const res = await request("/v1/me/username", { method: "PUT", token: session.accessToken, json: { username: sub } });
    if (res.status !== 200) throw new Error(`username failed: ${res.status}`);
    if (extra.displayName) await request("/v1/me/profile", { method: "PUT", token: session.accessToken, json: { displayName: extra.displayName } });
    return { token: session.accessToken, id: session.user.id, username: sub };
  };

  /** Makes two signed-up users friends: `a` asks, `b` accepts. */
  const befriend = async (a: { token: string; username: string }, b: { token: string; username: string }) => {
    const sent = await request(`/v1/friend-requests/${b.username}`, { method: "POST", token: a.token });
    const accepted = await request(`/v1/friend-requests/${a.username}/accept`, { method: "POST", token: b.token });
    if (sent.status !== 200 || accepted.status !== 200) throw new Error(`befriend failed: ${sent.status} ${accepted.status}`);
  };

  return { app, db, deps, pushed, apns, clock, logs, fetchMock, houseTimers, flushHouse, appleToken, googleToken, request, signIn, signUp, befriend };
}

const HEADERS = {
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  jpeg: [0xff, 0xd8, 0xff, 0xe0],
  mp4: [0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], // box size, "ftyp", "isom"
  webm: [0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81], // the EBML header
  html: [0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e, 0x3c, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3e],
};

/** `size` bytes that start like a real PNG, JPEG, MP4 or WebM file (or like HTML). */
export function fakeFile(kind: keyof typeof HEADERS, size: number): Uint8Array {
  const out = new Uint8Array(size).fill(7);
  out.set(HEADERS[kind].slice(0, size));
  return out;
}
