import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../lib/account/api";
import { SignInCanceled } from "../lib/account/credentials";
import { conflictCopy, identityRows, LinkedAccounts, type Identity } from "../lib/account/linking";
import { Session } from "../lib/account/session";
import { settle, userOf } from "./account";

const apple: Identity = { provider: "apple", email: "x7@privaterelay.appleid.com", relay: true, createdAt: "2026-11-20T08:00:00.000Z" };
const google: Identity = { provider: "google", email: "niloofar@gmail.com", relay: false, createdAt: "2026-11-21T08:00:00.000Z" };
const googleIn = { credential: { provider: "google" as const, idToken: "gid" } };

function fixture(items: Identity[], answer: { user?: object; switched?: boolean; status?: number; error?: string; username?: string | null } = {}) {
  let current = items;
  const user = { ...userOf("u1", "niloofar"), providers: items.map((one) => one.provider) };
  const sent: { path: string; body: unknown }[] = [];
  const send = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({ path: String(input), body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (answer.status) return Response.json({ error: answer.error, ...(answer.username === undefined ? {} : { username: answer.username }) }, { status: answer.status });
    return Response.json({ linked: true, switched: answer.switched ?? false, user: answer.user ?? user });
  }) as unknown as typeof fetch;
  const session = new Session(send);
  session.update(user);
  const api = {
    identities: vi.fn(async () => current),
    unlinkIdentity: vi.fn(async (provider: "apple" | "google") => {
      current = current.filter((one) => one.provider !== provider);
    }),
  };
  const linked = new LinkedAccounts(session, api);
  return { linked, session, api, sent, set: (next: Identity[]) => (current = next) };
}

describe("the rows of «حساب‌های وصل»", () => {
  it("shows the email, «مخفی (اپل)» for a relay address, and the missing provider as not linked", () => {
    expect(identityRows([apple])).toEqual([
      { provider: "apple", name: "اپل", linked: true, email: "مخفی (اپل)", canUnlink: false },
      { provider: "google", name: "گوگل", linked: false, canUnlink: false },
    ]);
    expect(identityRows([google])[0]).toMatchObject({ provider: "apple", linked: false });
    expect(identityRows([google])[1]).toMatchObject({ provider: "google", email: "niloofar@gmail.com" });
  });

  it("allows unlinking only when there are two, and an Apple identity with no email has none to show", () => {
    expect(identityRows([apple, google]).map((row) => row.canUnlink)).toEqual([true, true]);
    expect(identityRows([{ ...apple, email: null, relay: false }])[0]?.email).toBeUndefined();
  });
});

describe("the words of the sheet for a sign-in that belongs to another account", () => {
  it("names the account, and says only «another account» when the server gave no username", () => {
    expect(conflictCopy("google", "sara.ghazal").title).toContain("\u2066@sara.ghazal\u2069");
    expect(conflictCopy("google", "sara.ghazal").title).toContain("گوگل");
    expect(conflictCopy("apple", null).title).toContain("اپل");
    expect(conflictCopy("apple", null).title).toContain("یه حساب دیگه");
    expect(conflictCopy("apple", null).title).not.toContain("@");
    expect(conflictCopy("apple", null).message).not.toContain("@");
  });
});

describe("LinkedAccounts", () => {
  it("loads the identities", async () => {
    const { linked } = fixture([apple]);
    await linked.load();
    expect(linked.snapshot()).toMatchObject({ items: [apple], status: "ready" });
  });

  it("a load that fails says so, and can be tried again", async () => {
    const f = fixture([apple]);
    f.api.identities.mockRejectedValueOnce(new ApiError(0));
    await f.linked.load();
    expect(f.linked.snapshot().status).toBe("failed");
    await f.linked.load();
    expect(f.linked.snapshot().status).toBe("ready");
  });

  it("links through /auth/link, then lists again", async () => {
    const f = fixture([apple]);
    await f.linked.load();
    f.set([apple, google]);
    expect(await f.linked.link(Promise.resolve(googleIn))).toEqual({ kind: "linked", switched: false });
    expect(f.sent).toEqual([{ path: "/auth/link", body: { provider: "google", idToken: "gid" } }]);
    expect(f.linked.snapshot().items).toEqual([apple, google]);
  });

  it("a `switched` answer makes the session the other account's", async () => {
    const other = { ...userOf("u2", "sara"), providers: ["apple", "google"] as ("apple" | "google")[] };
    const f = fixture([apple], { switched: true, user: other });
    expect(await f.linked.link(Promise.resolve(googleIn))).toEqual({ kind: "linked", switched: true });
    expect(f.session.user?.id).toBe("u2");
  });

  it("a 409 identity_in_use asks for the sheet with the username, or null", async () => {
    const f = fixture([apple], { status: 409, error: "identity_in_use", username: "sara.ghazal" });
    expect(await f.linked.link(Promise.resolve(googleIn))).toEqual({ kind: "conflict" });
    expect(f.linked.snapshot().conflict).toEqual({ provider: "google", username: "sara.ghazal" });
    f.linked.dismissConflict();
    expect(f.linked.snapshot().conflict).toBeUndefined();
    const g = fixture([apple], { status: 409, error: "identity_in_use", username: null });
    await g.linked.link(Promise.resolve(googleIn));
    expect(g.linked.snapshot().conflict).toEqual({ provider: "google", username: null });
  });

  it("a 409 provider_taken, a refusal and a canceled sheet end in a line or nothing", async () => {
    const taken = fixture([apple], { status: 409, error: "provider_taken" });
    expect(await taken.linked.link(Promise.resolve(googleIn))).toMatchObject({ kind: "failed", message: expect.stringContaining("گوگل") });
    const limited = fixture([apple], { status: 429, error: "rate_limited" });
    expect(await limited.linked.link(Promise.resolve(googleIn))).toMatchObject({ kind: "failed", message: "یکم صبر کن و دوباره امتحان کن." });
    expect(await limited.linked.link(Promise.reject(new SignInCanceled()))).toEqual({ kind: "canceled" });
    expect(limited.sent).toHaveLength(1);
  });

  it("a rejected provider token keeps the session and says to try again; a refused session ends it", async () => {
    const bad = fixture([apple], { status: 401, error: "invalid_token" });
    expect(await bad.linked.link(Promise.resolve(googleIn))).toEqual({ kind: "failed", message: "ورود انجام نشد؛ دوباره امتحان کن." });
    expect(bad.session.snapshot().status).not.toBe("guest");
    const gone = fixture([apple], { status: 401, error: "unauthorized" });
    await gone.linked.link(Promise.resolve(googleIn));
    expect(gone.session.snapshot().status).toBe("guest");
  });

  it("unlinks, lists again, and takes the provider out of the user", async () => {
    const f = fixture([apple, google]);
    await f.linked.load();
    expect(await f.linked.unlink("google")).toBeUndefined();
    expect(f.api.unlinkIdentity).toHaveBeenCalledWith("google");
    expect(f.linked.snapshot().items).toEqual([apple]);
    expect(f.session.user?.providers).toEqual(["apple"]);
  });

  it("does not unlink the only one, and answers a failed Apple revoke with the try-again line, keeping both", async () => {
    const f = fixture([apple]);
    await f.linked.load();
    expect(await f.linked.unlink("apple")).toBeTruthy();
    expect(f.api.unlinkIdentity).not.toHaveBeenCalled();
    const g = fixture([apple, google]);
    await g.linked.load();
    g.api.unlinkIdentity.mockRejectedValueOnce(new ApiError(502, "apple_revoke_failed"));
    expect(await g.linked.unlink("apple")).toBe("الان نشد، یه کم دیگه دوباره امتحان کن");
    expect(g.linked.snapshot().items).toEqual([apple, google]);
    await settle();
  });
});
