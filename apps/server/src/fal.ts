import { randomInt } from "node:crypto";
import { and, eq } from "drizzle-orm";
import ghazalPaths from "./data/fal-ghazals.json" with { type: "json" };
import { games, messages } from "./db/schema.js";
import type { Deps } from "./deps.js";
import { playersOf, type PlayerRow } from "./games.js";
import { getOrCreateConversation, publishMessage } from "./messaging.js";

/** The 495 ghazals of Hafez's main section the fal draws from: the paths in `fal-ghazals.json`, which `tools/ganjoor/build.py` writes. */
export const FAL_GHAZALS: readonly string[] = ghazalPaths;
/** How long both players must hold at the same time, in milliseconds. It is also the `turnSeconds` of a fal game (in seconds). */
export const FAL_HOLD_MS = 2000;
/** An active fal game nobody opens is ended after this long. */
export const FAL_ACTIVE_MS = 3_600_000;

type Run = { gameId: string; players: PlayerRow[]; holding: Map<string, Date>; timer?: NodeJS.Timeout; done: boolean };

/**
 * The live فال دونفره games of this process. Both players press and hold; when both have been holding together for `holdMs` the server picks
 * a ghazal, ends the game, writes a `fal` message in the two people's chat and sends `fal.opened` to both. Letting go (or losing the last socket)
 * while the two were holding resets the count for both (`fal.reset`); holds one after the other never add up. The state lives in memory, so like
 * the hub this works for one server instance only. `pick` and `holdMs` can be set for tests; the timer is a plain `setTimeout`.
 */
export function createFals(deps: Deps, options: { pick?: () => string; holdMs?: number } = {}) {
  const { holdMs = FAL_HOLD_MS, pick = () => FAL_GHAZALS[randomInt(FAL_GHAZALS.length)]! } = options;
  const runs = new Map<string, Promise<Run | undefined>>();
  const open = new Set<Run>();

  const publishAll = (run: Run, event: Parameters<Deps["hub"]["publish"]>[1]) => {
    for (const p of run.players) deps.hub.publish(p.userId, event);
  };

  /** The run of an active fal game, read once. Undefined for any other game, so a message for it is ignored. */
  const runOf = (gameId: string): Promise<Run | undefined> => {
    let found = runs.get(gameId);
    if (!found) {
      found = (async () => {
        const [game] = await deps.db.select().from(games).where(eq(games.id, gameId));
        if (!game || game.kind !== "fal" || game.status !== "active") return undefined;
        const run: Run = { gameId, players: (await playersOf(deps.db, [gameId])).get(gameId)!, holding: new Map(), done: false };
        open.add(run);
        return run;
      })().catch(() => undefined);
      runs.set(gameId, found);
      void found.then((run) => run || runs.delete(gameId));
    }
    return found;
  };

  const forget = (run: Run) => {
    run.done = true;
    clearTimeout(run.timer);
    open.delete(run);
    runs.delete(run.gameId);
  };

  async function finish(run: Run) {
    const path = pick();
    const now = deps.now();
    const ended = await deps.db.transaction(async (tx) => {
      const [game] = await tx
        .update(games)
        .set({ status: "done", endedAt: now, endReason: "finished", falPath: path })
        .where(and(eq(games.id, run.gameId), eq(games.status, "active")))
        .returning();
      if (!game) return null;
      const [a, b] = run.players;
      const conversationId = await getOrCreateConversation(tx, a!.userId, b!.userId);
      const [line] = await tx
        .insert(messages)
        .values({ conversationId, senderId: null, kind: "fal", payload: { event: "fal", gameId: run.gameId, path }, createdAt: now })
        .returning();
      return line!;
    });
    if (!ended) return;
    publishMessage(deps, [run.players[0]!.userId, run.players[1]!.userId], ended);
    publishAll(run, { type: "fal.opened", gameId: run.gameId, path });
  }

  function opened(run: Run) {
    if (run.done) return;
    forget(run);
    finish(run).catch(() => deps.log("fal open failed"));
  }

  /** A player presses or lets go. A game they are not in (or that is not an active fal game) is ignored. */
  function change(run: Run, userId: string, holding: boolean) {
    const me = run.players.find((p) => p.userId === userId);
    if (!me || run.done || run.holding.has(userId) === holding) return;
    if (holding && !deps.hub.isOnline(userId)) return; // the last socket closed while this hold was on its way
    const since = deps.now();
    const other = run.players.find((p) => p.userId !== userId)!;
    deps.hub.publish(other.userId, { type: "fal.hold", gameId: run.gameId, user: me.username, holding, since: since.toISOString() });
    if (holding) {
      run.holding.set(userId, since);
      if (run.holding.size === run.players.length) run.timer = setTimeout(() => opened(run), holdMs);
    } else {
      run.holding.delete(userId);
      if (run.timer) {
        clearTimeout(run.timer);
        run.timer = undefined;
        publishAll(run, { type: "fal.reset", gameId: run.gameId });
      }
    }
  }

  return {
    async hold(userId: string, gameId: string, holding: boolean) {
      const run = await runOf(gameId);
      if (run) change(run, userId, holding);
    },
    /** The player's last socket closed: they let go in every game they were holding in. */
    offline(userId: string) {
      for (const run of open) change(run, userId, false);
    },
    /** The game ended some other way: forget it. */
    abort(gameId: string) {
      void runs.get(gameId)?.then((run) => run && forget(run));
    },
    stop() {
      for (const run of [...open]) forget(run);
    },
  };
}

export type Fals = ReturnType<typeof createFals>;
