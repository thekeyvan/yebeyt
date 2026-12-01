import { describe, expect, it } from "vitest";
import { ApiError } from "../lib/account/api";
import { FriendGames } from "../lib/play/friendGames";
import { GameInviteModel } from "../lib/play/inviteModel";
import { openedGameURL } from "../lib/play/linkTarget";
import { fakeServer, ok, refuse, type Answer, type Seen } from "./friends";
import { game, niloofar } from "./play";

// The games' calls for inviting after a game was made and joining by the code of its link, and the invite block of the waiting screen.

const clock = Date.parse("2026-11-24T10:00:00.000Z");
const waiting = game({ id: "made", status: "waiting", turn: null, players: [niloofar] });

function rig(handler: (request: Seen) => Answer) {
  const server = fakeServer(handler);
  const games = new FriendGames({ api: server.api, me: () => "niloofar", now: () => clock });
  return { games, server };
}

const face = (username: string, canPlay = true) => ({ username, displayName: null, avatar: null, canPlay });

describe("inviting people to a game that waits", () => {
  it("posts the usernames to the game, and remembers who was invited, with the people the game was made for", async () => {
    const { games, server } = rig((request) => (request.path === "/v1/games" ? ok({ game: waiting, invited: ["sara.ghazal"], skipped: [] }) : ok({ invited: ["kian_k"], skipped: [{ username: "ghost", reason: "not_found" }] })));
    await games.create("mosh", 120, ["sara.ghazal"]);
    expect([...games.invitedTo("made")]).toEqual(["sara.ghazal"]);
    const result = await games.invite("made", ["kian_k", "ghost"]);
    expect(result).toEqual({ invited: ["kian_k"], skipped: [{ username: "ghost", reason: "not_found" }] });
    expect(server.to("/v1/games/made/invite")[0]).toMatchObject({ method: "POST", json: { invite: ["kian_k", "ghost"] } });
    expect([...games.invitedTo("made")]).toEqual(["sara.ghazal", "kian_k"]);
  });

  it("remembers nothing of an invitation that was refused", async () => {
    const { games } = rig(() => refuse(409, "game_not_waiting"));
    await expect(games.invite("made", ["kian_k"])).rejects.toBeInstanceOf(ApiError);
    expect(games.invitedTo("made").size).toBe(0);
  });
});

describe("joining by the code of a link", () => {
  it("takes the seat by the code and keeps the game", async () => {
    const started = game({ id: "g9", code: "7KQ3" });
    const { games, server } = rig(() => ok(started));
    expect(await games.joinByCode("7kq3")).toEqual({ game: started });
    expect(server.requests[0]).toMatchObject({ method: "POST", path: "/v1/games/by-code/7kq3/join" });
    expect(games.game("g9")?.id).toBe("g9");
  });

  it("says why it could not: gone, full or offline", async () => {
    const answers: Record<string, Answer> = { gone: refuse(404, "not_found"), full: refuse(409, "game_full"), offline: "offline", busy: refuse(503, "busy") };
    for (const [name, answer] of Object.entries(answers)) {
      const { games } = rig(() => answer);
      expect(await games.joinByCode("7KQ3"), name).toEqual({ failure: name === "busy" ? "offline" : name });
    }
  });
});

describe("what a joined game opens", () => {
  it("is مشاعره, رودررو or the فال دونفره by its kind", () => {
    expect(openedGameURL(game({ id: "g1", kind: "mosh" }))).toBe("/games/mosh/g1");
    expect(openedGameURL(game({ id: "d1", kind: "duel" }))).toBe("/games/duel/d1");
    expect(openedGameURL(game({ id: "f1", kind: "fal" }))).toBe("/fal/pair?game=f1");
  });
});

describe("the invite block of the waiting screen", () => {
  const friends = { friends: async () => ({ items: [face("sara.ghazal"), face("yebeyt", false), face("kian_k"), face("mahsa.m"), face("bardia"), face("aryan")], nextCursor: null }) };

  function block(invited: string[] = []) {
    const calls: string[][] = [];
    const done = new Set(invited);
    const games = {
      invitedTo: () => done,
      invite: async (_id: string, usernames: readonly string[]) => (calls.push([...usernames]), usernames.forEach((name) => done.add(name)), { invited: [...usernames], skipped: [] }),
    };
    return { model: new GameInviteModel("made", games as never, friends), calls, games };
  }

  it("offers three friends who can play and were not invited yet", async () => {
    const { model } = block(["sara.ghazal"]);
    await model.load();
    expect(model.people.map((person) => person.username)).toEqual(["kian_k", "mahsa.m", "bardia"]);
  });

  it("invites one, and says «دعوت شد» for it, once", async () => {
    const { model, calls } = block();
    await model.load();
    expect(model.state("kian_k")).toBe("idle");
    expect(await model.invite("kian_k")).toBeUndefined();
    expect(await model.invite("kian_k")).toBeUndefined();
    expect(calls).toEqual([["kian_k"]]);
    expect(model.state("kian_k")).toBe("invited");
    expect(model.state("mahsa.m")).toBe("idle");
  });

  it("counts somebody who already has the card as invited, with no line", async () => {
    const { games } = rig((request) => (request.path === "/v1/me/friends" ? ok({ items: [face("kian_k")], nextCursor: null }) : ok({ invited: [], skipped: [{ username: "kian_k", reason: "already_invited" }] })));
    const model = new GameInviteModel("made", games, { friends: async () => ({ items: [face("kian_k")], nextCursor: null }) } as never);
    await model.load();
    expect(await model.invite("kian_k")).toBeUndefined();
    expect(model.state("kian_k")).toBe("invited");
  });

  it("gives the line when the server skipped them or was not reached, and lets the press try again", async () => {
    let answer: () => Promise<{ invited: string[]; skipped: { username: string; reason: "friends_only" }[] }> = async () => ({ invited: [], skipped: [{ username: "kian_k", reason: "friends_only" }] });
    const model = new GameInviteModel("made", { invitedTo: () => new Set<string>(), invite: () => answer() } as never, friends);
    await model.load();
    expect(await model.invite("kian_k")).toBe("kian_k فقط از دوستاش دعوت به بازی می‌گیره");
    expect(model.state("kian_k")).toBe("idle");
    answer = async () => Promise.reject(new ApiError(0));
    expect(await model.invite("kian_k")).toBeTruthy();
    expect(model.state("kian_k")).toBe("idle");
  });

  it("adds a person found with «بیشتر» after the three, and invites them", async () => {
    const { model, calls } = block();
    await model.load();
    expect(await model.add({ username: "arian", displayName: "آرین", avatar: null })).toBeUndefined();
    expect(model.people.at(-1)?.username).toBe("arian");
    expect(calls).toEqual([["arian"]]);
    expect(model.state("arian")).toBe("invited");
  });
});
