import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { identities, users } from "../src/db/schema.js";
import { NONCE, makeHarness, type Harness } from "./helpers.js";

let h: Harness;
beforeEach(async () => {
  h = await makeHarness();
});

const sha = (email: string) => createHash("sha256").update(email).digest("hex");
type Person = { username: string; displayName: string | null; visibility: string; friendship: string; following: boolean; isFriend: boolean; canPlay: boolean; hashes: string[] };

/** A new person who signed in with Google and this verified email (a gmail.com address is linkable), then chose `username`. */
const withEmail = async (username: string, email: string) => {
  const res = await h.request("/v1/auth/google", { method: "POST", json: { idToken: await h.googleToken(`g-${username}`, {}, { email, email_verified: true }) } });
  expect(res.status).toBe(200);
  const s = (await res.json()) as { accessToken: string; user: { id: string } };
  expect((await h.request("/v1/me/username", { method: "PUT", token: s.accessToken, json: { username } })).status).toBe(200);
  return { token: s.accessToken, id: s.user.id, username };
};
type User = Awaited<ReturnType<typeof withEmail>>;
const send = (u: User, hashes: unknown) => h.request("/v1/people/contacts", { method: "POST", token: u.token, json: { hashes } });
const found = async (u: User, emails: string[]) => {
  const res = await send(u, emails.map(sha));
  expect(res.status).toBe(200);
  return ((await res.json()) as { items: Person[] }).items;
};
const names = (items: Person[]) => items.map((p) => p.username).sort();

describe("POST /v1/people/contacts", () => {
  it("needs a sign-in", async () => {
    expect((await h.request("/v1/people/contacts", { method: "POST", json: { hashes: [] } })).status).toBe(401);
  });

  it("finds the people whose email is in the list, with how we stand", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const sara = await withEmail("sara", "sara@gmail.com");
    const kian = await withEmail("kian", "Kian@Gmail.com");
    await withEmail("other", "other@gmail.com");
    await h.befriend(me, sara);
    expect((await h.request("/v1/me/visibility", { method: "PUT", token: kian.token, json: { visibility: "public" } })).status).toBeLessThan(300);
    expect((await h.request("/v1/follows/kian", { method: "POST", token: me.token })).status).toBeLessThan(300);

    // The phone trims and lower-cases before hashing; "kian@gmail.com" is what it sends for «Kian@Gmail.com».
    const items = await found(me, ["sara@gmail.com", "kian@gmail.com", "nobody@gmail.com"]);
    expect(names(items)).toEqual(["kian", "sara"]);
    const by = (n: string) => items.find((p) => p.username === n)!;
    expect(by("sara")).toMatchObject({ visibility: "private", friendship: "friends", isFriend: true, following: false, canPlay: true });
    expect(by("kian")).toMatchObject({ visibility: "public", friendship: "none", isFriend: false, following: true, canPlay: true });
  });

  it("echoes the hashes of the request that matched each person, sorted, and never one that was not sent", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const sara = await withEmail("sara", "sara@gmail.com");
    await h.db.insert(identities).values({ userId: sara.id, provider: "apple", subject: "sara-apple", email: "sara@example.com", emailSha256: sha("sara@example.com") });
    await h.db.insert(identities).values({ userId: sara.id, provider: "apple", subject: "sara-apple-2", email: "sara2@example.com", emailSha256: sha("sara2@example.com") });
    await withEmail("kian", "kian@gmail.com");
    const items = await found(me, ["sara@example.com", "sara@gmail.com", "kian@gmail.com", "nobody@gmail.com"]);
    const by = (n: string) => items.find((p) => p.username === n)!;
    expect(by("sara").hashes).toEqual([sha("sara@example.com"), sha("sara@gmail.com")].sort());
    expect(by("sara").hashes).not.toContain(sha("sara2@example.com"));
    expect(by("kian").hashes).toEqual([sha("kian@gmail.com")]);
    expect(items).toHaveLength(2);
  });

  it("never returns me, nor an account that switched findability off", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const hidden = await withEmail("hidden", "hidden@gmail.com");
    await withEmail("seen", "seen@gmail.com");
    expect((await h.request("/v1/me/privacy", { method: "PUT", token: hidden.token, json: { findableByEmail: false } })).status).toBeLessThan(300);
    expect(names(await found(me, ["me@gmail.com", "hidden@gmail.com", "seen@gmail.com"]))).toEqual(["seen"]);
    // Switching it back on makes them findable again.
    await h.request("/v1/me/privacy", { method: "PUT", token: hidden.token, json: { findableByEmail: true } });
    expect(names(await found(me, ["hidden@gmail.com"]))).toEqual(["hidden"]);
  });

  it("never returns someone blocked either way", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const a = await withEmail("blockedbyme", "a@gmail.com");
    const b = await withEmail("blockedme", "b@gmail.com");
    await withEmail("fine", "c@gmail.com");
    expect((await h.request("/v1/blocks/blockedbyme", { method: "PUT", token: me.token })).status).toBeLessThan(300);
    expect((await h.request("/v1/blocks/mina", { method: "PUT", token: b.token })).status).toBeLessThan(300);
    expect(a.id).not.toBe(b.id);
    expect(names(await found(me, ["a@gmail.com", "b@gmail.com", "c@gmail.com"]))).toEqual(["fine"]);
  });

  it("never matches an Apple private relay address, which is never hashed", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const relay = "abc123@privaterelay.appleid.com";
    const res = await h.request("/v1/auth/apple", {
      method: "POST",
      json: { identityToken: await h.appleToken("apple-relay", { email: relay, email_verified: "true", is_private_email: "true" }), nonce: NONCE },
    });
    const s = (await res.json()) as { accessToken: string; user: { id: string } };
    await h.request("/v1/me/username", { method: "PUT", token: s.accessToken, json: { username: "relayed" } });
    const [row] = await h.db.select().from(identities).where(eq(identities.userId, s.user.id));
    expect(row!.email).toBe(relay);
    expect(row!.emailSha256).toBeNull();
    expect(await found(me, [relay])).toEqual([]);
    // A normal address keeps its hash; only the null hash keeps a relay address out.
    const [plain] = await h.db.select().from(identities).where(eq(identities.userId, me.id));
    expect(plain!.emailSha256).toBe(sha("me@gmail.com"));
  });

  it("matches an Apple account with a real address and fills the hash on every sign-in", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const res = await h.request("/v1/auth/apple", {
      method: "POST",
      json: { identityToken: await h.appleToken("apple-real", { email: "Real@Example.com", email_verified: "true", is_private_email: "false" }), nonce: NONCE },
    });
    const s = (await res.json()) as { accessToken: string; user: { id: string } };
    await h.request("/v1/me/username", { method: "PUT", token: s.accessToken, json: { username: "real" } });
    expect(names(await found(me, ["real@example.com"]))).toEqual(["real"]);
    // A known identity that signs in again with a new address gets the new hash.
    await h.request("/v1/auth/apple", {
      method: "POST",
      json: { identityToken: await h.appleToken("apple-real", { email: "new@example.com", email_verified: "true", is_private_email: "false" }), nonce: NONCE },
    });
    expect(await found(me, ["real@example.com"])).toEqual([]);
    expect(names(await found(me, ["new@example.com"]))).toEqual(["real"]);
  });

  it("leaves out the house account and people with no username", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const [house] = await h.db.select({ id: users.id }).from(users).where(eq(users.isHouse, true));
    await h.db.insert(identities).values({ userId: house!.id, provider: "google", subject: "house-id", email: "house@gmail.com", emailSha256: sha("house@gmail.com") });
    expect(await found(me, ["house@gmail.com"])).toEqual([]);
    const res = await h.request("/v1/auth/google", { method: "POST", json: { idToken: await h.googleToken("g-nameless", {}, { email: "nameless@gmail.com", email_verified: true }) } });
    expect(res.status).toBe(200);
    expect(await found(me, ["nameless@gmail.com"])).toEqual([]);
  });

  it("takes up to 1000 hashes of 64 lower-case hex digits, no more", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const many = (n: number) => Array.from({ length: n }, (_, i) => sha(`p${i}@x.com`));
    expect((await send(me, many(1000))).status).toBe(200);
    expect((await send(me, many(1001))).status).toBe(400);
    expect((await send(me, ["abc"])).status).toBe(400);
    expect((await send(me, ["G".repeat(64)])).status).toBe(400);
    expect((await send(me, [sha("a").toUpperCase()])).status).toBe(400);
    expect((await send(me, "nope")).status).toBe(400);
    expect((await h.request("/v1/people/contacts", { method: "POST", token: me.token, json: { hashes: [], extra: 1 } })).status).toBe(400);
    expect(await found(me, [])).toEqual([]);
  });

  it("answers 413 for a body over 80 KB, and that does not use up the 5 calls", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const res = await h.request("/v1/people/contacts", { method: "POST", token: me.token, json: { hashes: [sha("a")], pad: "x".repeat(81 * 1024) } });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "payload_too_large" });
    for (let i = 0; i < 5; i++) expect((await send(me, [])).status).toBe(200);
  });

  it("allows 5 calls an hour per user, then 429 until the hour is over; a rejected body does not count", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const other = await withEmail("other", "other@gmail.com");
    expect((await send(me, ["x"])).status).toBe(400);
    for (let i = 0; i < 5; i++) expect((await send(me, [])).status).toBe(200);
    const res = await send(me, []);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "rate_limited" });
    expect((await send(other, [])).status).toBe(200);
    h.clock.time = new Date(h.clock.time.getTime() + 61 * 60_000);
    // The access token has run out by now; the limit has reset.
    expect((await send({ ...me, token: (await h.signIn("g-mina")).accessToken }, [])).status).toBe(200);
  });

  it("stores and logs nothing it was sent: no table holds a hash that was not already a sign-in's, and the log has no body", async () => {
    const me = await withEmail("mina", "me@gmail.com");
    const sara = await withEmail("sara", "sara@gmail.com");
    const sent = ["sara@gmail.com", "stranger@example.com", "other@example.org"].map(sha);
    const strangerOnly = sent.slice(1);
    const before = await dump();
    expect((await send(me, sent)).status).toBe(200);
    expect((await send(me, strangerOnly)).status).toBe(200);
    const after = await dump();
    expect(after).toEqual(before); // not one row changed, in any table
    for (const hash of strangerOnly) expect(after.join("\n")).not.toContain(hash);
    // sara's hash lives only in her identity row, where sign-in put it.
    expect(after.filter((row) => row.includes(sha("sara@gmail.com")))).toHaveLength(1);
    expect(sara.id).not.toBe(me.id);
    expect(h.logs.filter((l) => l.includes("people/contacts"))).toEqual([expect.stringMatching(/^POST \/v1\/people\/contacts 200 \d+ms$/), expect.stringMatching(/^POST \/v1\/people\/contacts 200 \d+ms$/)]);
    for (const hash of sent) expect(h.logs.join("\n")).not.toContain(hash);
  });
});

/** Every row of every table, as text, to see what a call left behind. */
async function dump(): Promise<string[]> {
  const tables = ((await h.db.execute(sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`)) as unknown as { rows: { table_name: string }[] }).rows;
  const out: string[] = [];
  for (const { table_name } of tables) {
    const rows = ((await h.db.execute(sql.raw(`select t::text as r from "${table_name}" t order by 1`))) as unknown as { rows: { r: string }[] }).rows;
    for (const r of rows) out.push(`${table_name}: ${r.r}`);
  }
  return out;
}
