import { z } from "zod";
import { beforeEach, describe, expect, it } from "vitest";
import { makeHarness, type Harness } from "./helpers.js";

let h: Harness;
beforeEach(async () => {
  h = await makeHarness();
});

const DEFAULTS = {
  keptVisibility: "friends",
  dailyVisibility: "friends",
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
const put = (token: string, json: unknown) => h.request("/v1/me/privacy", { method: "PUT", token, json });
const get = async (token: string) => (await h.request("/v1/me/privacy", { token })).json();

describe("privacy", () => {
  it("requires sign-in", async () => {
    expect((await h.request("/v1/me/privacy")).status).toBe(401);
    expect((await h.request("/v1/me/privacy", { method: "PUT", json: {} })).status).toBe(401);
  });

  it("returns the defaults before anything is stored", async () => {
    const { accessToken } = await h.signIn();
    expect(await get(accessToken)).toEqual(DEFAULTS);
  });

  it("changes only the fields sent", async () => {
    const { accessToken } = await h.signIn();
    const res = await put(accessToken, { keptVisibility: "me", inGlobalLeaderboard: true });
    expect(res.status).toBe(200);
    // An older app's divan switch also decides who sees the likes.
    const expected = { ...DEFAULTS, keptVisibility: "me", keptAudience: "me", reactionsAudience: "me", inGlobalLeaderboard: true };
    expect(await res.json()).toEqual(expected);
    const next = await put(accessToken, { messagesFrom: "all", showOnline: false });
    expect(await next.json()).toEqual({ ...expected, messagesFrom: "all", showOnline: false });
    expect(await get(accessToken)).toEqual({ ...expected, messagesFrom: "all", showOnline: false });
  });

  it("accepts an empty object and returns the settings unchanged", async () => {
    const { accessToken } = await h.signIn();
    expect(await (await put(accessToken, {})).json()).toEqual(DEFAULTS);
    await put(accessToken, { allowReposts: false });
    expect(await (await put(accessToken, {})).json()).toEqual({ ...DEFAULTS, allowReposts: false });
  });

  it("keeps each user's settings apart", async () => {
    const a = await h.signIn("g-1");
    const b = await h.signIn("g-2");
    await put(a.accessToken, { dailyVisibility: "me" });
    expect(await get(b.accessToken)).toEqual(DEFAULTS);
  });

  it("rejects values outside the enums, wrong types and unknown fields", async () => {
    const { accessToken } = await h.signIn();
    for (const bad of [
      { keptVisibility: "all" },
      { dailyVisibility: "public" },
      { keptVisibility: "everyone" },
      { dailyVisibility: "everyone" },
      { reactionsAudience: "public" },
      { reactionsVisibility: "all" },
      { keptAudience: "all" },
      { findableByEmail: "yes" },
      { messagesFrom: "me" },
      { gameInvitesFrom: "me" },
      { showOnline: "yes" },
      { allowReposts: null },
      { other: true },
    ]) {
      const res = await put(accessToken, bad);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid_request" });
    }
  });

  it("keeps the two older fields two-valued, so an app that knows only friends|me still decodes the response", async () => {
    // The shape of the older apps' decoder (PrivacyStore.swift, lib/me/privacy.ts before the audiences).
    const old = z.strictObject({
      keptVisibility: z.enum(["friends", "me"]),
      dailyVisibility: z.enum(["friends", "me"]),
      showOnline: z.boolean(),
      inGlobalLeaderboard: z.boolean(),
      messagesFrom: z.enum(["all", "friends"]),
      gameInvitesFrom: z.enum(["all", "friends"]),
      allowReposts: z.boolean(),
    }).loose();
    const { accessToken } = await h.signIn();
    expect(old.safeParse(await get(accessToken)).success).toBe(true); // nothing stored
    const stored = await (await put(accessToken, { keptAudience: "everyone", dailyAudience: "everyone", reactionsAudience: "everyone" })).json();
    expect(old.safeParse(stored).success).toBe(true);
    expect(stored).toMatchObject({ keptVisibility: "friends", dailyVisibility: "friends", keptAudience: "everyone", dailyAudience: "everyone", reactionsAudience: "everyone" });
    const read = await get(accessToken);
    expect(old.safeParse(read).success).toBe(true);
    expect(read).toMatchObject({ keptVisibility: "friends", dailyAudience: "everyone" });
  });

  it("lets the new field win when both are sent, and takes the older divan switch for the likes only when no likes value is sent", async () => {
    const { accessToken } = await h.signIn();
    expect(await (await put(accessToken, { keptVisibility: "me", keptAudience: "everyone", dailyVisibility: "me", dailyAudience: "friends" })).json()).toMatchObject({
      keptAudience: "everyone", keptVisibility: "friends", dailyAudience: "friends", dailyVisibility: "friends", reactionsAudience: "me",
    });
    expect(await (await put(accessToken, { keptVisibility: "friends", reactionsAudience: "me" })).json()).toMatchObject({ keptAudience: "friends", reactionsAudience: "me" });
    expect(await (await put(accessToken, { keptAudience: "me" })).json()).toMatchObject({ keptAudience: "me", reactionsAudience: "me" });
    expect(await (await put(accessToken, { keptAudience: "everyone", reactionsAudience: "friends" })).json()).toMatchObject({ keptAudience: "everyone", reactionsAudience: "friends" });
  });

  it("still hides a friend's likes from the feed when an older app switches its divan to me", async () => {
    const ali = await h.signUp("ali");
    const sara = await h.signUp("sara");
    await h.befriend(ali, sara);
    await h.request("/v1/reactions/like?key=%2Fa%2Fb%231", { method: "PUT", token: sara.token });
    const items = async () => ((await (await h.request("/v1/feed", { token: ali.token })).json()) as { items: unknown[] }).items;
    expect(await items()).toHaveLength(1);
    await put(sara.token, { keptVisibility: "me" });
    expect(await items()).toHaveLength(0);
    await put(sara.token, { keptVisibility: "friends" });
    expect(await items()).toHaveLength(1);
  });
});
