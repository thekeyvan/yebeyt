import { describe, expect, it } from "vitest";
import { identitiesHeader, linkConflictHeader } from "../lib/account/debug";
import { upstream } from "../lib/api/upstream";

const spec = (account: object) => `debug-${Buffer.from(JSON.stringify(account)).toString("base64url")}`;
type Session = { accessToken: string; user: { id: string; username: string | null; providers: string[] } };

async function signIn(account: object = {}): Promise<Session> {
  const id = crypto.randomUUID();
  return (await (await upstream({ method: "POST", path: "/v1/auth/apple", body: JSON.stringify({ identityToken: spec({ id, ...account }), nonce: "n" }) })).json()) as Session;
}
const call = (session: Session, method: string, path: string, body?: unknown, headers?: Record<string, string>) =>
  upstream({ method, path, credential: session.accessToken, ...(body === undefined ? {} : { body: JSON.stringify(body) }), ...(headers ? { headers } : {}) });
const list = async (session: Session, headers?: Record<string, string>) => ((await (await call(session, "GET", "/v1/me/identities", undefined, headers)).json()) as { items: { provider: string; email: string | null; relay: boolean }[] }).items;

describe("the debug server's linked sign-ins", () => {
  it("starts with the provider the account signed in with, and takes the first state from the header", async () => {
    expect((await list(await signIn({ username: "a1" }))).map((item) => item.provider)).toEqual(["apple"]);
    expect((await list(await signIn({ provider: "google" }))).map((item) => item.provider)).toEqual(["google"]);
    const both = await list(await signIn(), { [identitiesHeader]: "both" });
    expect(both).toEqual([expect.objectContaining({ provider: "apple", relay: true }), expect.objectContaining({ provider: "google", relay: false, email: expect.stringContaining("@gmail.com") })]);
    expect((await list(await signIn(), { [identitiesHeader]: "google" })).map((item) => item.provider)).toEqual(["google"]);
  });

  it("links the other provider to the account, and the user's providers follow", async () => {
    const session = await signIn({ username: "me1" });
    const answer = await call(session, "POST", "/v1/me/identities", { provider: "google", idToken: spec({ id: "g1" }) });
    expect(answer.status).toBe(200);
    const body = (await answer.json()) as { linked: boolean; switched: boolean; user: { providers: string[] } };
    expect(body).toMatchObject({ linked: true, switched: false, user: { providers: ["apple", "google"] } });
    expect((await list(session)).map((item) => item.provider)).toEqual(["apple", "google"]);
  });

  it("switches an empty account into the account of a sign-in that has a username, with that account's session", async () => {
    const session = await signIn({ username: null });
    const answer = await call(session, "POST", "/v1/me/identities", { provider: "google", idToken: spec({ id: "old-1", username: "sara" }) });
    const body = (await answer.json()) as { switched: boolean; user: { id: string; username: string }; accessToken: string; refreshToken: string };
    expect(body).toMatchObject({ linked: true, switched: true, user: { id: "old-1", username: "sara" } });
    expect(body.accessToken).toBeTruthy();
    expect(body.refreshToken).toBeTruthy();
  });

  it("refuses with identity_in_use when both have usernames, and always for the conflict header", async () => {
    const both = await call(await signIn({ username: "me2" }), "POST", "/v1/me/identities", { provider: "google", idToken: spec({ id: "o", username: "other.one" }) });
    expect([both.status, await both.json()]).toEqual([409, { error: "identity_in_use", username: "other.one" }]);
    const forced = await call(await signIn({ username: null }), "POST", "/v1/me/identities", { provider: "google", idToken: spec({}) }, { [linkConflictHeader]: "1" });
    expect([forced.status, await forced.json()]).toEqual([409, { error: "identity_in_use", username: "sara.ghazal" }]);
  });

  it("unlinks one of two, and refuses the last", async () => {
    const session = await signIn({ username: "me3" });
    expect((await call(session, "DELETE", "/v1/me/identities/apple")).status).toBe(409);
    await call(session, "POST", "/v1/me/identities", { provider: "google", idToken: spec({}) });
    expect((await call(session, "DELETE", "/v1/me/identities/apple")).status).toBe(204);
    expect((await list(session)).map((item) => item.provider)).toEqual(["google"]);
    expect((await call(session, "DELETE", "/v1/me/identities/apple")).status).toBe(404);
    const last = await call(session, "DELETE", "/v1/me/identities/google");
    expect([last.status, await last.json()]).toEqual([409, { error: "last_identity" }]);
  });
});
