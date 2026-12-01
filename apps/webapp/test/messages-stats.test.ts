import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChatModel } from "../lib/messages/chat";
import { MessagesCenter } from "../lib/messages/center";
import { FriendsCenter } from "../lib/friends/center";
import { trackEvent } from "../lib/stats";
import { fakeServer, ok, refuse, type Seen } from "./friends";
import { FakeSockets, message, now, sara, tick } from "./messages";

vi.mock("../lib/stats", () => ({ trackEvent: vi.fn(), trackView: vi.fn() }));

beforeEach(() => vi.mocked(trackEvent).mockClear());

const answer = (request: Seen) => {
  if (request.method === "POST" && request.path === "/v1/conversations") return ok({ id: "c1", other: sara });
  if (request.method === "POST" && request.path === "/v1/conversations/c1/messages") return ok(message("m1", { fromMe: true, text: "سلام" }));
  return refuse(404, "not_found");
};

function center() {
  const server = fakeServer(answer);
  const friends = new FriendsCenter({ user: undefined }, server.api);
  const made = new MessagesCenter({ friends, api: server.api, sockets: new FakeSockets(), token: async () => ({ token: "t1", url: "wss://x/v1/live" }), wait: () => tick(2) });
  return { center: made, server };
}

describe("message-sent", () => {
  it("is counted once for a text sent in an open chat", async () => {
    const server = fakeServer(answer);
    const chat = new ChatModel({ id: "c1", other: sara }, server.api, () => now, () => "new-1");
    chat.send("سلام");
    await tick(5);
    expect(server.requests.filter((r) => r.path === "/v1/conversations/c1/messages")).toHaveLength(1);
    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith("message-sent");
  });

  it("is counted once for a text or a couplet sent through the center (the challenge to a friend, the fal card)", async () => {
    const { center: made } = center();
    expect(await made.sendText("بیا بازی کنیم", "sara")).toBeUndefined();
    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(await made.sendCouplet("hafez/ghazal/sh3/1", "sara")).toBeUndefined();
    expect(trackEvent).toHaveBeenCalledTimes(2);
    expect(vi.mocked(trackEvent).mock.calls.map(([event]) => String(event))).toEqual(["message-sent", "message-sent"]);
  });

  it("is not counted for a send that failed", async () => {
    const server = fakeServer((request) => (request.path === "/v1/conversations" ? ok({ id: "c1", other: sara }) : refuse(500, "boom")));
    const friends = new FriendsCenter({ user: undefined }, server.api);
    const made = new MessagesCenter({ friends, api: server.api, sockets: new FakeSockets(), token: async () => ({ token: "t1", url: "wss://x/v1/live" }), wait: () => tick(2) });
    expect(await made.sendText("سلام", "sara")).toBeDefined();
    expect(trackEvent).not.toHaveBeenCalled();
  });
});
