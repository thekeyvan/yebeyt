import { describe, expect, it, vi } from "vitest";
import { AccountModel } from "../lib/account/accountModel";
import { Session } from "../lib/account/session";
import { BlockedPeople } from "../lib/friends/blockedPeople";
import { FeedModel } from "../lib/friends/feed";
import { activityLine } from "../lib/friends/feedText";
import { followCopy, followToast, followTitle, whyLine } from "../lib/friends/follow";
import { PersonModel } from "../lib/friends/person";
import { SuggestionsModel } from "../lib/friends/suggestions";
import { GameStats } from "../lib/games/stats";
import { earnedBadges } from "../lib/me/badges";
import { isSeen, markSeen, showsVisibilityCard } from "../lib/me/visibilityCard";
import { settle, userOf } from "./account";
import { fakeServer, none, ok, person, refuse } from "./friends";
import { memoryStorage } from "./storage";

const profile = (extra: Record<string, unknown> = {}) => ({
  ...person("negar", "نگار"), friendsCount: 12, friendship: "none", isFriend: false, canMessage: false, league: { tier: 2 }, weekPoints: null,
  visibility: "public", following: false, canFollow: true, canSeeActivity: true, badges: ["streak7"], ...extra,
});
const like = (key: string, at = "2026-11-24T08:00:00.000Z") => ({ type: "like", key, at });

describe("following on a person's page", () => {
  const page = (answer: (method: string, path: string) => ReturnType<typeof ok> | ReturnType<typeof none> | ReturnType<typeof refuse>, extra: Record<string, unknown> = {}) => {
    const notes: string[] = [];
    const server = fakeServer(({ method, path }) => (path === "/v1/users/negar" ? ok(profile(extra)) : answer(method, path)));
    return { server, notes, model: new PersonModel("negar", server.api, (text) => notes.push(text)) };
  };

  it("shows at once, calls POST then DELETE, and does nothing for the state it is in", async () => {
    const { model, server } = page(() => none());
    await model.load();
    const done = model.setFollowing(true);
    expect(model.snapshot().profile?.following).toBe(true); // before the server answered
    expect(model.snapshot().isFollowBusy).toBe(true);
    await done;
    await model.setFollowing(true);
    await model.setFollowing(false);
    expect(server.requests.filter((request) => request.path.startsWith("/v1/follows")).map((request) => `${request.method} ${request.path}`)).toEqual(["POST /v1/follows/negar", "DELETE /v1/follows/negar"]);
    expect(model.snapshot().profile?.following).toBe(false);
    expect(model.snapshot().isFollowBusy).toBe(false);
  });

  it("goes back with a line when the server refuses, and reads a page that turned private again", async () => {
    const { model, notes, server } = page((method) => (method === "POST" ? refuse(409, "private") : none()));
    await model.load();
    server.respond(({ method, path }) => (path === "/v1/users/negar" ? ok(profile({ visibility: "private", canFollow: false, canSeeActivity: false })) : method === "POST" ? refuse(409, "private") : none()));
    await model.setFollowing(true);
    expect(notes).toEqual([followCopy.privatePage]);
    expect(model.snapshot().profile).toMatchObject({ following: false, canSeeActivity: false });
  });

  it("goes back with the usual line for another refusal", async () => {
    const { model, notes } = page(() => refuse(429, "rate_limited"));
    await model.load();
    await model.setFollowing(true);
    expect(model.snapshot().profile?.following).toBe(false);
    expect(notes).toEqual(["یه کم بعد دوباره امتحان کن"]);
    expect(followToast(new Error("x"))).not.toBe(followCopy.privatePage);
  });
});

describe("what a person shows", () => {
  const server = (answer: (query: string) => ReturnType<typeof ok> | ReturnType<typeof refuse>) => fakeServer(({ path, query }) => (path === "/v1/users/negar" ? ok(profile()) : answer(query)));

  it("loads the first page of each kind, newest first, then the next by the cursor, and keeps one of a line seen twice", async () => {
    const s = server((query) => ok(query.includes("cursor=p2") ? { items: [like("/hafez/ghazal/sh1#0", "2026-11-23T08:00:00.000Z"), like("/hafez/ghazal/sh3#0")], nextCursor: null } : { items: [like("/hafez/ghazal/sh3#0")], nextCursor: "p2" }));
    const model = new PersonModel("negar", s.api);
    await model.loadActivity("reactions");
    await model.loadActivity("reactions"); // there already: nothing is asked
    expect(s.requests.filter((request) => request.path.endsWith("/activity"))).toHaveLength(1);
    await model.loadMore("reactions");
    expect(model.activity("reactions").items.map((item) => item.key)).toEqual(["/hafez/ghazal/sh3#0", "/hafez/ghazal/sh1#0"]);
    expect(model.activity("reactions").nextCursor).toBeUndefined();
    expect(s.requests[0]!.query).toBe("kind=reactions");
    expect(s.requests[1]!.query).toBe("kind=reactions&cursor=p2");
    expect(model.activity("daily").phase).toBe("idle");
  });

  it("says «hidden» for a 403 private and asks again after a friendship began, and retries a failure", async () => {
    const s = server(() => refuse(403, "private"));
    const model = new PersonModel("negar", s.api);
    await model.load();
    await model.loadActivity("daily");
    expect(model.activity("daily").phase).toBe("hidden");
    await model.loadActivity("daily"); // hidden: not asked again by itself
    expect(s.requests.filter((request) => request.path.endsWith("/activity"))).toHaveLength(1);
    s.respond(({ path, query }) => (path === "/v1/users/negar" ? ok(profile({ friendship: "friends" })) : ok({ items: [like(query)], nextCursor: null })));
    await model.load(); // the friendship changed: what was hidden is asked for again
    expect(model.activity("daily").phase).toBe("idle");
    await model.loadActivity("daily");
    expect(model.activity("daily").phase).toBe("loaded");
    s.respond(() => ({ status: 500 }));
    await model.loadActivity("reactions");
    expect(model.activity("reactions").phase).toBe("failed");
    s.respond(() => ok({ items: [], nextCursor: null }));
    await model.loadActivity("reactions");
    expect(model.activity("reactions").phase).toBe("loaded");
  });

  it("names the favourite poets from the likes, the most often first, two at most", async () => {
    const keys = ["/saadi/ghazal/sh1#0", "/hafez/ghazal/sh3#0", "/hafez/ghazal/sh3#1", "/rumi/ghazal/sh1#0", "/rumi/ghazal/sh2#0", "/attar/x#0"];
    const s = server(() => ok({ items: keys.map((key, index) => like(key, `2026-11-24T08:00:0${index}.000Z`)), nextCursor: null }));
    const model = new PersonModel("negar", s.api);
    expect(model.favouritePoetSlugs).toEqual([]);
    await model.loadActivity("reactions");
    expect(model.favouritePoetSlugs).toEqual(["hafez", "rumi"]);
  });

  it("says each line of the page", () => {
    const now = new Date("2026-11-24T10:00:00.000Z");
    expect(activityLine({ type: "like", key: "/a/b#0", at: "2026-11-24T08:00:00.000Z" }, now)).toBe("پسندید · ۲ ساعت پیش");
    expect(activityLine({ type: "repost", key: "/a/b#0", at: "2026-11-21T10:00:00.000Z" }, now)).toBe("بازنشر کرد · ۳ روز پیش");
    expect(activityLine({ type: "daily", date: "2026-11-24", tries: 2, at: "2026-11-24T09:00:00.000Z" }, now)).toBe("معمای امروز رو با ۲ فرصت حل کرد");
  });
});

describe("the people to follow (SuggestionsModel)", () => {
  const found = [{ ...person("negar", "نگار"), why: "taste" }, { ...person("arman", "آرمان"), why: "friends" }];

  it("loads them and keeps who was followed here across a new load; a guest loads nothing", async () => {
    const server = fakeServer(({ path }) => (path === "/v1/people/suggestions" ? ok({ items: found }) : none()));
    const guest = new SuggestionsModel({ isSignedIn: false }, server.api);
    await guest.load();
    expect(server.requests).toHaveLength(0);
    const model = new SuggestionsModel({ isSignedIn: true }, server.api);
    await model.load();
    expect(await model.setFollowing(true, "negar")).toBeUndefined();
    await model.load();
    expect(model.snapshot().entries.map((entry) => [entry.person.username, entry.following])).toEqual([["negar", true], ["arman", false]]);
    expect(server.to("/v1/follows/negar").map((request) => request.method)).toEqual(["POST"]);
  });

  it("shows a follow at once, takes it back with the line when refused, and drops a person who is gone", async () => {
    let refusal = refuse(409, "private");
    const server = fakeServer(({ path }) => (path === "/v1/people/suggestions" ? ok({ items: found }) : refusal));
    const model = new SuggestionsModel({ isSignedIn: true }, server.api);
    await model.load();
    const pending = model.setFollowing(true, "negar");
    expect(model.snapshot().entries[0]!.following).toBe(true);
    expect(model.snapshot().pending.has("negar")).toBe(true);
    expect(await pending).toBe(followCopy.privatePage);
    expect(model.snapshot().entries[0]!.following).toBe(false);
    expect(model.snapshot().pending.size).toBe(0);
    refusal = refuse(404, "not_found");
    await model.setFollowing(true, "negar");
    expect(model.snapshot().entries.map((entry) => entry.person.username)).toEqual(["arman"]);
  });

  it("says why, and the words of following", () => {
    expect([whyLine("taste"), whyLine("league"), whyLine("friends")]).toEqual(["شاعرهای محبوبتون یکیه", "توی لیگ تو هست", "دوست دوستاته"]);
    expect([followTitle(false), followTitle(true)]).toEqual(["دنبال کن", "دنبالش می‌کنی"]);
  });
});

describe("«تازه‌ها» (FeedModel)", () => {
  const item = (name: string, suggested: boolean) => ({ type: "like", user: person(name), key: "/a/b#0", at: "2026-11-24T08:00:00.000Z", suggested });

  it("asks for the suggested fill-up on the first page only", async () => {
    const server = fakeServer(({ path, query }) => (path === "/v1/reactions/counts" ? ok({}) : ok(query.includes("cursor") ? { items: [], nextCursor: null } : { items: [item("a", false)], nextCursor: "2" })));
    const feed = new FeedModel({ isSignedIn: true }, server.api);
    await feed.refresh();
    await feed.loadMore(new BlockedPeople({ user: { id: "u1" } as never }));
    expect(server.to("/v1/feed").map((call) => call.query)).toEqual(["suggest=1", "cursor=2"]);
  });

  it("follows nobody while only suggested items come, and then loads the people to follow", async () => {
    const server = fakeServer(({ path }) => (path === "/v1/people/suggestions" ? ok({ items: [{ ...person("negar"), why: "taste" }] }) : path === "/v1/reactions/counts" ? ok({}) : ok({ items: [item("kian_k", true)], nextCursor: null })));
    const blocked = new BlockedPeople({ user: { id: "u1" } as never });
    const feed = new FeedModel({ isSignedIn: true }, server.api);
    expect(feed.followsNobody(blocked)).toBe(false); // nothing has come yet
    await feed.refresh();
    await settle();
    expect(feed.followsNobody(blocked)).toBe(true);
    expect(feed.suggestions.snapshot().entries.map((entry) => entry.person.username)).toEqual(["negar"]);
  });

  it("does not follow nobody once an item of a friend or a follow is there, and asks for no people then", async () => {
    const server = fakeServer(({ path }) => (path === "/v1/reactions/counts" ? ok({}) : ok({ items: [item("sara", false), item("kian_k", true)], nextCursor: null })));
    const blocked = new BlockedPeople({ user: { id: "u1" } as never });
    const feed = new FeedModel({ isSignedIn: true }, server.api);
    await feed.refresh();
    await settle();
    expect(feed.followsNobody(blocked)).toBe(false);
    expect(server.to("/v1/people/suggestions")).toHaveLength(0);
    blocked.add("sara"); // the only item of a friend was blocked: nobody is left
    expect(feed.followsNobody(blocked)).toBe(true);
  });
});

describe("the page choice and the taste (AccountModel)", () => {
  const fixture = (taste: { poets: string[]; moods: string[] }, failing = false) => {
    const user = userOf("u1", "ali");
    const send = (async () => Response.json({ user })) as unknown as typeof fetch;
    const session = new Session(send);
    const api = {
      putProgress: vi.fn(async () => undefined),
      setDisplayName: vi.fn(async () => user),
      setUsername: vi.fn(async () => user),
      setVisibility: vi.fn(async (visibility: "public" | "private") => (failing ? Promise.reject(new Error("no")) : { ...user, visibility })),
      setTaste: vi.fn(async (_poets: string[], _moods: string[]) => (failing ? Promise.reject(new Error("no")) : undefined)),
    };
    const stats = new GameStats(memoryStorage(), () => new Date("2026-11-23T10:00:00Z"));
    const account = new AccountModel(session, stats, { apple: async () => ({ credential: { provider: "google", idToken: "g" } }) }, api, { poets: new Set(taste.poets), moods: new Set(taste.moods) });
    return { account, session, api };
  };

  it("sends the taste after a sign-in, sorted, and only when there is one", async () => {
    const f = fixture({ poets: ["saadi", "hafez"], moods: ["love"] });
    expect((await f.account.signInWith({ credential: { provider: "google", idToken: "g" } })).kind).toBe("signedIn");
    expect(f.api.setTaste).toHaveBeenCalledWith(["hafez", "saadi"], ["love"]);
    const none = fixture({ poets: [], moods: [] });
    await none.account.signInWith({ credential: { provider: "google", idToken: "g" } });
    expect(none.api.setTaste).not.toHaveBeenCalled();
  });

  it("does not let a taste that could not be sent spoil the sign-in", async () => {
    const f = fixture({ poets: ["hafez"], moods: [] }, true);
    expect((await f.account.signInWith({ credential: { provider: "google", idToken: "g" } })).kind).toBe("signedIn");
  });

  it("sets the page, and says why when it could not", async () => {
    const f = fixture({ poets: [], moods: [] });
    await f.session.restore();
    f.session.update(userOf("u1", "ali"));
    expect(await f.account.setVisibility("public")).toBeNull();
    expect(f.session.user?.visibility).toBe("public");
    const bad = fixture({ poets: [], moods: [] }, true);
    expect(await bad.account.setVisibility("private")).toBe("یه مشکلی پیش اومد؛ یه بار دیگه امتحان کن.");
  });
});

describe("the one-time card and the badges of a page", () => {
  it("shows once for an account whose page is private, and never for a public one or after it was answered", () => {
    const storage = memoryStorage();
    expect(showsVisibilityCard(storage, { id: "u1", visibility: "private" })).toBe(true);
    expect(showsVisibilityCard(storage, { id: "u1", visibility: "public" })).toBe(false);
    expect(showsVisibilityCard(storage, undefined)).toBe(false);
    markSeen(storage, "u1");
    markSeen(storage, "u1");
    expect(isSeen(storage, "u1")).toBe(true);
    expect(showsVisibilityCard(storage, { id: "u1", visibility: "private" })).toBe(false);
    expect(showsVisibilityCard(storage, { id: "u2", visibility: "private" })).toBe(true); // another account is asked on its own
    expect(JSON.parse(storage.getItem("me.visibilityCard.seen")!)).toEqual(["u1"]);
  });

  it("names the badges the server sent, all earned, and none for ids it does not know", () => {
    expect(earnedBadges(["streak7"]).map((badge) => [badge.id, badge.title, badge.earned])).toEqual([["streak7", "۷ روز", true]]);
    expect(earnedBadges(["firstMosh", "streak7", "nope"]).map((badge) => badge.id)).toEqual(["streak7", "firstMosh"]);
    expect(earnedBadges([])).toEqual([]);
  });
});
