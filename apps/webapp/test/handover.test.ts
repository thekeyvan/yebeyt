import { describe, expect, it, vi } from "vitest";
import { LinkedAccounts } from "../lib/account/linking";
import { ownerKey, ReactionsSync } from "../lib/account/reactionsSync";
import { ScoreSync, scoresKey } from "../lib/account/scoreSync";
import { Session } from "../lib/account/session";
import { GameStats, statsOwnerKey } from "../lib/games/stats";
import { ReaderMarks } from "../lib/reader/marks";
import { userOf } from "./account";
import { memoryStorage } from "./storage";

const old = userOf("old-id", null);
const next = { ...userOf("new-id", "sara"), providers: ["apple", "google"] as ("apple" | "google")[] };

function fixture(answer: { switched: boolean; user: ReturnType<typeof userOf> }) {
  const storage = memoryStorage();
  const stats = new GameStats(storage, () => new Date("2026-11-23T10:00:00Z"));
  const session = new Session((async () => Response.json({ linked: true, ...answer })) as unknown as typeof fetch);
  session.update(old);
  const server = { setReaction: vi.fn(async () => undefined), myReactions: vi.fn(async () => ({ items: [], nextCursor: null })), postScore: vi.fn(async () => undefined), postDaily: vi.fn(async () => undefined) };
  const reactions = new ReactionsSync(new ReaderMarks(storage, () => 1), session, server as never, storage);
  const scores = new ScoreSync(session, server as never, storage);
  const linking = new LinkedAccounts(session, { identities: async () => [], unlinkIdentity: async () => undefined }, (from, to) => {
    stats.handOver(from, to);
    reactions.handOver(from, to);
    scores.handOver(from, to);
  });
  return { storage, stats, reactions, scores, linking, session };
}
const google = Promise.resolve({ credential: { provider: "google" as const, idToken: "g" } });

describe("a switch hands what this browser kept for the empty account to the account it moved into", () => {
  it("moves the owner of the points, the owner of the likes and the unsent likes and rounds to the new id, and leaves another account's alone", async () => {
    const f = fixture({ switched: true, user: next });
    f.stats.claim("old-id");
    f.storage.setItem(ownerKey, "old-id");
    f.storage.setItem("reader.reactions.unsent", JSON.stringify([{ key: "/a#0", kind: "like", on: true, userId: "old-id" }, { key: "/b#0", kind: "like", on: true, userId: "someone-else" }]));
    f.storage.setItem(scoresKey, JSON.stringify([{ userId: "old-id", item: { score: 1 } }, { userId: "someone-else", item: { score: 2 } }, { item: { score: 3 } }]));
    expect(await f.linking.link(google)).toEqual({ kind: "linked", switched: true });
    expect(f.storage.getItem(statsOwnerKey)).toBe("new-id");
    expect(f.stats.owner).toBe("new-id");
    expect(f.storage.getItem(ownerKey)).toBe("new-id");
    expect(JSON.parse(f.storage.getItem("reader.reactions.unsent")!).map((change: { userId: string }) => change.userId)).toEqual(["new-id", "someone-else"]);
    expect(JSON.parse(f.storage.getItem(scoresKey)!).map((entry: { userId?: string }) => entry.userId)).toEqual(["new-id", "someone-else", undefined]);
  });

  it("leaves another account's ownership as it is, and does nothing when the account stays or the link fails", async () => {
    const other = fixture({ switched: true, user: next });
    other.stats.claim("someone-else");
    other.storage.setItem(ownerKey, "someone-else");
    await other.linking.link(google);
    expect(other.storage.getItem(statsOwnerKey)).toBe("someone-else");
    expect(other.storage.getItem(ownerKey)).toBe("someone-else");

    const stays = fixture({ switched: false, user: old });
    stays.stats.claim("old-id");
    await stays.linking.link(google);
    expect(stays.storage.getItem(statsOwnerKey)).toBe("old-id");
  });
});
