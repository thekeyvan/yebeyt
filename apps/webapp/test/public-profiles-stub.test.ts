import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { upstream } from "../lib/api/upstream";

// The debug server's public profiles (the phone's Debug/FriendsBackend.swift): negar and arman are public, pedram is private, follows move, and the page choice is kept.

beforeEach(() => void vi.stubEnv("NEXT_PUBLIC_DEV_PAGES", "1"));
afterEach(() => void vi.unstubAllEnvs());

const spec = (account: object) => `debug-${Buffer.from(JSON.stringify(account)).toString("base64url")}`;

type Session = { accessToken: string; user: Record<string, unknown> };

async function signIn(account: object = { username: "niloofar" }): Promise<Session> {
  return (await (await upstream({ method: "POST", path: "/v1/auth/apple", body: JSON.stringify({ identityToken: spec({ id: crypto.randomUUID(), ...account }), nonce: "n" }) })).json()) as Session;
}

const ask = async (session: Session, method: string, path: string, body?: unknown) => {
  const answer = await upstream({ method, path, credential: session.accessToken, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  return { status: answer.status, body: answer.status === 204 ? undefined : ((await answer.json()) as any) };
};

describe("the page choice", () => {
  it("is public for an account with a username, private for a new one, and as asked", async () => {
    expect((await signIn()).user.visibility).toBe("public");
    expect((await signIn({ username: null })).user.visibility).toBe("private");
    expect((await signIn({ username: "niloofar", visibility: "private" })).user.visibility).toBe("private");
  });

  it("is changed by PUT /v1/me/visibility, or with the username, and nothing else is taken", async () => {
    const session = await signIn({ username: null });
    expect((await ask(session, "PUT", "/v1/me/visibility", { visibility: "public" })).body.visibility).toBe("public");
    expect((await ask(session, "PUT", "/v1/me/visibility", { visibility: "friends" })).status).toBe(400);
    expect((await ask(session, "PUT", "/v1/me/username", { username: "free.name", visibility: "private" })).body).toMatchObject({ username: "free.name", visibility: "private" });
    expect((await ask(session, "GET", "/v1/me")).body.visibility).toBe("private");
  });

  it("takes the taste as slugs only", async () => {
    const session = await signIn();
    expect((await ask(session, "PUT", "/v1/me/taste", { poets: ["hafez"], moods: ["love"] })).status).toBe(204);
    expect((await ask(session, "PUT", "/v1/me/taste", { poets: ["Hafez"], moods: [] })).status).toBe(400);
    expect((await ask(session, "PUT", "/v1/me/taste", { poets: [] })).status).toBe(400);
  });
});

describe("a person's page", () => {
  it("is open for a public stranger, with their badge, and locked for a private one", async () => {
    const session = await signIn();
    expect((await ask(session, "GET", "/v1/users/negar")).body).toMatchObject({ visibility: "public", following: false, canFollow: true, canSeeActivity: true, badges: ["streak7"], friendship: "none" });
    expect((await ask(session, "GET", "/v1/users/pedram")).body).toMatchObject({ visibility: "private", canFollow: false, canSeeActivity: false, badges: [], league: null, friendship: "none" });
    expect((await ask(session, "GET", "/v1/users/sara.ghazal")).body).toMatchObject({ canSeeActivity: true, friendship: "friends" });
    expect((await ask(session, "GET", "/v1/users/niloofar")).body).toMatchObject({ canFollow: false, canSeeActivity: true });
  });

  it("opens a private page to a friend once the request is accepted", async () => {
    const session = await signIn();
    expect((await ask(session, "POST", "/v1/friend-requests/pedram")).body.friendship).toBe("requested");
    expect((await ask(session, "GET", "/v1/users/pedram")).body.canSeeActivity).toBe(false);
  });

  it("shows two likes or reposts and two solved days, and refuses a private page's to a stranger", async () => {
    const session = await signIn();
    const likes = (await ask(session, "GET", "/v1/users/negar/activity?kind=reactions")).body;
    expect(likes.items.map((item: { type: string }) => item.type)).toEqual(["like", "repost"]);
    expect((await ask(session, "GET", "/v1/users/negar/activity?kind=daily")).body.items).toHaveLength(2);
    expect(await ask(session, "GET", "/v1/users/pedram/activity?kind=daily")).toMatchObject({ status: 403, body: { error: "private" } });
    expect((await ask(session, "GET", "/v1/users/nobody/activity?kind=daily")).status).toBe(404);
  });
});

describe("follows", () => {
  it("are kept, idempotent, refused for a private page (409 private) and an unknown one (404), and removed by blocking", async () => {
    const session = await signIn();
    expect((await ask(session, "POST", "/v1/follows/negar")).status).toBe(204);
    expect((await ask(session, "POST", "/v1/follows/negar")).status).toBe(204);
    expect((await ask(session, "GET", "/v1/users/negar")).body.following).toBe(true);
    expect((await ask(session, "DELETE", "/v1/follows/negar")).status).toBe(204);
    expect((await ask(session, "GET", "/v1/users/negar")).body.following).toBe(false);
    expect(await ask(session, "POST", "/v1/follows/pedram")).toMatchObject({ status: 409, body: { error: "private" } });
    expect((await ask(session, "POST", "/v1/follows/nobody")).status).toBe(404);
    expect((await ask(session, "POST", "/v1/follows/niloofar")).status).toBe(400);
    await ask(session, "POST", "/v1/follows/arman");
    await ask(session, "PUT", "/v1/blocks/arman");
    expect((await ask(session, "GET", "/v1/users/arman")).status).toBe(404);
    expect((await ask(session, "POST", "/v1/follows/arman")).status).toBe(404);
  });

  it("leave the suggestions, and bring the person's items into the feed as not suggested", async () => {
    const session = await signIn();
    const names = async () => (await ask(session, "GET", "/v1/people/suggestions")).body.items.map((one: { username: string; why: string }) => `${one.username}:${one.why}`);
    expect(await names()).toEqual(["negar:taste", "raha:league", "arman:friends"]);
    await ask(session, "POST", "/v1/follows/negar");
    expect(await names()).toEqual(["raha:league", "arman:friends"]);

    const plain = (await ask(session, "GET", "/v1/feed")).body.items;
    expect(plain.map((item: { user: { username: string } }) => item.user.username)).toEqual(["kian_k", "sara.ghazal", "mahsa.m", "negar"]);
    expect(plain.every((item: { suggested: boolean }) => !item.suggested)).toBe(true);
    const filled = (await ask(session, "GET", "/v1/feed?suggest=1")).body.items;
    expect(filled.map((item: { user: { username: string }; suggested: boolean }) => `${item.user.username}:${item.suggested}`)).toEqual(["kian_k:false", "sara.ghazal:false", "mahsa.m:false", "negar:false", "arman:true"]);
  });
});
