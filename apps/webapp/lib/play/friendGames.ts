import { Store } from "../reader/store";
import { ApiError, type Api } from "../account/api";
import type { LiveEvent } from "../messages/liveEvents";
import { trackEvent } from "../stats";
import { playCopy } from "./copy";
import { DuelState } from "./duelState";
import { FalPairHold } from "../fal/pairHold";
import { duelAnswerFrame, falHoldFrame } from "./liveGameEvents";
import { MoshState } from "./moshState";
import type { MoshCandidate } from "./moshSuggestions";
import { otherThan, playerOf, type FriendGame, type GameCreated, type GameInvited, type GameScore, type LobbyKind } from "./models";

/** Why a game could not be opened: no way to the server (try again), or the server has no such game for me (gone, or ended). */
export type GameLoadFailure = "offline" | "gone";

/** Why a game could not be joined by its code: no such game (or it is over), somebody took the seat first, or no way to the server. */
export type JoinFailure = GameLoadFailure | "full";

/** The server could not be reached (status 0, the door's 502) or was busy (503): the game may well be there. */
export const loadFailureOf = (error: unknown): GameLoadFailure => (error instanceof ApiError && [0, 502, 503].includes(error.status) ? "offline" : "gone");

type GamesApi = Pick<Api, "createGame" | "createFalGame" | "joinGame" | "joinGameByCode" | "inviteToGame" | "game" | "myGames" | "playMove" | "resign">;

type Options = {
  api: GamesApi;
  /** My username, undefined while nobody is signed in. */
  me: () => string | undefined;
  now?: () => number;
};

/**
 * The games with friends of this browser: the games I know (by id), the live state of a رودررو, and the calls that play them. Live events and the lists meet
 * here, as in `MessagesCenter`; the screens only read it. The state is a counter that grows with every change (Play/FriendGames.swift).
 */
export class FriendGames extends Store<number> {
  private readonly games = new Map<string, FriendGame>();
  /** The ids of my games from the last read of `/v1/me/games`, newest first. */
  private mineIDs: string[] = [];
  /** The list of my games has been asked for once (answered or not), and whether it was answered: the بازی tab shows nothing about games with friends before the first, and «نوبت هیچ‌کس نیست» only after the second. */
  mineAsked = false;
  mineLoaded = false;
  private readonly duels = new Map<string, DuelState>();
  /** The two rings of each فال دونفره that is open on this page. */
  private readonly fals = new Map<string, FalPairHold>();
  /** Who got the card of each game that waits (when it was made, or by `invite`), for the invite block to say «دعوت شد». */
  private readonly invitedByGame = new Map<string, Set<string>>();
  /** Why a game that is not known could not be read (a game already known keeps showing when a later read fails). */
  private readonly loadFailures = new Map<string, GameLoadFailure>();
  /** Sends a text over the live socket; false when it is not open. */
  sendLive?: (text: string) => boolean;
  /** A line to show for a moment over the tabs (a guest answered my challenge). */
  toast?: (line: string) => void;
  private readonly now: () => number;
  /** A counter that orders what happens here: a read (or a move's answer) that was asked for before a live event came is older than that event, and must not put the game back. */
  private tick = 0;
  private readonly touched = new Map<string, number>();

  constructor(private readonly options: Options) {
    super(0);
    this.now = options.now ?? Date.now;
  }

  get me(): string | undefined {
    return this.options.me();
  }

  game(id: string): FriendGame | undefined {
    return this.games.get(id);
  }

  /** My games from the last read, newest first. */
  get mine(): FriendGame[] {
    return this.mineIDs.flatMap((id) => this.games.get(id) ?? []);
  }

  /** A game of mine is going or waiting for the other person (the بازی tab has something to show besides «نوبت هیچ‌کس نیست»). */
  get hasOpenGame(): boolean {
    return this.mine.some((game) => game.status !== "done");
  }

  /** The state of a مشاعره game as I see it; undefined when I am not signed in or the game is not known. */
  mosh(id: string): MoshState | undefined {
    const game = this.games.get(id);
    const me = this.me;
    return game && me ? new MoshState(game, me) : undefined;
  }

  /** The مشاعره game where it is my turn and the time runs out first; undefined when no turn is mine. */
  get urgentMosh(): MoshState | undefined {
    const me = this.me;
    if (!me) return undefined;
    const waiting = this.mine.filter((game) => game.kind === "mosh" && game.status === "active" && game.turn?.username === me);
    const first = waiting.sort((a, b) => Date.parse(a.turn!.deadline) - Date.parse(b.turn!.deadline))[0];
    return first && new MoshState(first, me);
  }

  // Reading

  async refreshMine(): Promise<void> {
    const ticket = this.nextTick();
    let list: FriendGame[];
    try {
      list = await this.options.api.myGames();
    } catch {
      this.mineAsked = true;
      this.changed();
      return;
    }
    this.mineAsked = true;
    this.mineLoaded = true;
    this.mineIDs = list.map((game) => game.id);
    for (const game of list) this.store(game, ticket);
    this.changed();
  }

  /** Why the game could not be read, when it is not known. */
  loadFailure(id: string): GameLoadFailure | undefined {
    return this.loadFailures.get(id);
  }

  /** One game with its couplets or rounds. Nothing changes when it can't be read, but a game I don't know yet says why. */
  async load(id: string): Promise<FriendGame | undefined> {
    const ticket = this.nextTick();
    this.loadFailures.delete(id);
    try {
      this.store(await this.options.api.game(id), ticket);
    } catch (error) {
      if (!this.games.has(id)) this.loadFailures.set(id, loadFailureOf(error));
    }
    this.changed();
    return this.games.get(id);
  }

  /** The socket (re)connected: events were missed, so what is open is read again. */
  async reconnected(): Promise<void> {
    if (!this.me) return;
    for (const [id, state] of this.fals) this.fals.set(id, state.cleared()); // the server let go of my finger with my last socket; the other's may have lifted unseen
    this.changed();
    await this.refreshMine();
    for (const game of [...this.games.values()]) if (game.status !== "done") await this.load(game.id);
  }

  // Playing

  /** Makes a game and sends the invitations. Throws what the server said. */
  async create(kind: LobbyKind, turnSeconds: number | undefined, invite: readonly string[]): Promise<GameCreated> {
    const made = await this.options.api.createGame(kind, turnSeconds, invite);
    this.store(made.game);
    this.invitedByGame.set(made.game.id, new Set(made.invited));
    this.changed();
    return made;
  }

  /** «بزن بریم»: takes the seat by the game's id. Returns the line to show when it failed. */
  async join(id: string): Promise<string | undefined> {
    try {
      const ticket = this.nextTick();
      this.store(await this.options.api.joinGame(id), ticket);
      this.changed();
      return undefined;
    } catch (error) {
      return playCopy.gameError(error);
    }
  }

  /** Sends the card of a game that waits to more people. Throws what the server said. */
  async invite(id: string, usernames: readonly string[]): Promise<GameInvited> {
    const result = await this.options.api.inviteToGame(id, usernames);
    this.invitedByGame.set(id, new Set([...this.invitedTo(id), ...result.invited, ...result.skipped.filter((one) => one.reason === "already_invited").map((one) => one.username)]));
    return result;
  }

  /** Who the card of this game went to since this page knew it. */
  invitedTo(id: string): ReadonlySet<string> {
    return this.invitedByGame.get(id) ?? new Set();
  }

  /** The link of a game, `/g/<code>`: takes the seat by its code. The game, or why not. */
  async joinByCode(code: string): Promise<{ game: FriendGame } | { failure: JoinFailure }> {
    try {
      const ticket = this.nextTick();
      const game = await this.options.api.joinGameByCode(code);
      this.store(game, ticket);
      this.changed();
      return { game };
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      return { failure: status === 409 ? "full" : status === 404 ? "gone" : "offline" };
    }
  }

  /** Plays a couplet. Returns the line to show when the move was refused. */
  async play(candidate: MoshCandidate, id: string): Promise<string | undefined> {
    const letter = this.mosh(id)?.requiredLetter;
    try {
      const ticket = this.nextTick();
      this.store(await this.options.api.playMove(id, candidate.key, candidate.couplet.m1, candidate.couplet.m2), ticket);
      this.changed();
      return undefined;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "turn_over" || code === "not_your_turn" || code === "game_not_active") await this.load(id); // the game moved on
      return playCopy.moveError(error, letter);
    }
  }

  /** «کم آوردم»: the other player wins. */
  async resign(id: string): Promise<string | undefined> {
    try {
      const ticket = this.nextTick();
      this.store(await this.options.api.resign(id), ticket);
      this.changed();
      return undefined;
    } catch (error) {
      if ((error as { code?: string }).code === "game_not_active") await this.load(id);
      return playCopy.moveError(error);
    }
  }

  // فال دونفره

  /** Makes a فال دونفره for a friend, or for a link (no friend). Throws what the server said. */
  async createFal(friend?: string): Promise<FriendGame> {
    const made = await this.options.api.createFalGame(friend);
    this.store(made.game);
    this.changed();
    return made.game;
  }

  fal(id: string): FalPairHold {
    return this.fals.get(id) ?? FalPairHold.idle;
  }

  /** My finger went down or lifted: the ring follows at once and the other player is told. A press that could not be sent (the socket is not open) is taken back. */
  holdFal(id: string, holding: boolean): void {
    const step = holding ? this.fal(id).press(this.now()) : this.fal(id).release(this.now());
    if (!step.send) return;
    this.fals.set(id, step.state);
    this.changed();
    if (this.sendLive?.(falHoldFrame(id, holding)) || !holding) return;
    const again = this.fal(id);
    if (!again.fingerDown) return;
    this.fals.set(id, again.release(this.now()).state); // the press did not leave the page: the ring goes back and the finger can try again
    this.changed();
    this.toast?.(playCopy.holdNotSent);
  }

  /** The page was hidden: a finger that was down is lifted (and the other player told), as a key held across the switch never comes up. */
  letGoFals(): void {
    for (const [id, state] of [...this.fals]) if (state.fingerDown) this.holdFal(id, false);
  }

  /** A frame of the animation: the rings move on. */
  advanceFal(id: string): void {
    const state = this.fals.get(id);
    if (!state?.isActive) return;
    this.fals.set(id, state.advance(this.now()));
    this.changed();
  }

  // رودررو

  /**
   * The live state of a duel: what the events have told so far, or a fresh one from the game. A game that is done (read after a reconnect, or opened from a list) has
   * its end from the game itself. Undefined while nobody has joined.
   */
  duel(id: string): DuelState | undefined {
    const me = this.me;
    const game = this.games.get(id);
    const other = me && game ? otherThan(game, me) : undefined;
    if (!me || !game || !other) return undefined;
    let state = this.duels.get(id);
    if (!state) this.duels.set(id, (state = new DuelState(id, me, other.username)));
    if (game.status === "done" && !state.isEnded && game.endReason) {
      const scores: GameScore[] = game.players.map(({ username, score }) => ({ username, score }));
      state.apply({ type: "game.ended", gameId: id, winner: game.winner, reason: game.endReason, scores, couplets: game.rounds }, this.now());
    }
    return state;
  }

  /** I choose an option: it is shown at once and sent over the socket. */
  answer(option: number, id: string): void {
    const state = this.duel(id);
    const round = state?.question?.round;
    if (!state || round === undefined || !state.choose(option)) return;
    this.changed();
    if (this.sendLive?.(duelAnswerFrame(id, round, option))) return;
    if (state.chosen === option && state.question?.round === round) {
      state.undoChoice(); // the answer did not leave the page: the choice is taken back and can be made again
      this.changed();
      this.toast?.(playCopy.answerNotSent);
    }
  }

  // Events

  handle(event: LiveEvent): void {
    switch (event.type) {
      case "game.started":
        this.touched.set(event.game.id, this.nextTick());
        this.store(event.game);
        break;
      case "game.move": {
        this.touched.set(event.gameId, this.nextTick());
        const game = this.games.get(event.gameId);
        if (!game) return;
        const moves = game.moves.some((move) => move.n === event.move.n) ? game.moves : [...game.moves, event.move];
        this.games.set(event.gameId, this.withScores({ ...game, moves }, event.scores));
        break;
      }
      case "game.turn": {
        this.touched.set(event.gameId, this.nextTick());
        const game = this.games.get(event.gameId);
        if (game) this.games.set(event.gameId, { ...game, turn: { username: event.username, deadline: event.deadline } });
        break;
      }
      case "game.ended": {
        this.touched.set(event.gameId, this.nextTick());
        const game = this.games.get(event.gameId);
        if (!game) return;
        if (game.status !== "done" && (game.kind === "mosh" || game.kind === "duel")) trackEvent("game-finished", game.kind);
        const ended = this.withScores({ ...game, status: "done", winner: event.winner, endReason: event.reason, endedAt: new Date(this.now()).toISOString(), turn: null, rounds: event.couplets.length > 0 ? event.couplets : game.rounds }, event.scores);
        this.games.set(event.gameId, ended);
        this.applyToDuel(event, event.gameId);
        break;
      }
      case "duel.question":
        this.applyToDuel(event, event.question.gameId);
        break;
      case "duel.answered":
      case "duel.round":
        this.applyToDuel(event, event.gameId);
        break;
      case "fal.hold":
        if (event.username === this.me) return;
        this.fals.set(event.gameId, this.fal(event.gameId).theirHold(event.holding, this.now()));
        break;
      case "fal.reset":
        this.fals.set(event.gameId, this.fal(event.gameId).reset(this.now()));
        break;
      case "fal.opened": {
        this.touched.set(event.gameId, this.nextTick());
        const game = this.games.get(event.gameId);
        if (game) this.games.set(event.gameId, { ...game, status: "done", falPath: event.path });
        this.fals.set(event.gameId, this.fal(event.gameId).open(event.path));
        break;
      }
      case "challenge.result":
        if (event.result.username === null) this.toast?.(playCopy.liveResult(event.result));
        return;
      default:
        return;
    }
    this.changed();
  }

  private applyToDuel(event: Parameters<DuelState["apply"]>[0], id: string): void {
    if (this.games.get(id)?.kind === "fal") return;
    this.duel(id)?.apply(event, this.now());
  }

  private withScores(game: FriendGame, scores: readonly GameScore[]): FriendGame {
    return { ...game, players: game.players.map((player) => ({ ...player, score: scores.find((score) => score.username === player.username)?.score ?? player.score })) };
  }

  /** Keeps what a list or an event brought, with the couplets and rounds the game already had when the new one has none. */
  private store(game: FriendGame, asked?: number): void {
    if (asked !== undefined && (this.touched.get(game.id) ?? 0) > asked) return; // an event came after this was asked: it is the older word
    const old = this.games.get(game.id);
    this.games.set(game.id, { ...game, moves: game.moves.length === 0 && old ? old.moves : game.moves, rounds: game.rounds.length === 0 && old ? old.rounds : game.rounds });
    const me = this.me;
    // A فال دونفره is not one of the games of the بازی tab (the server leaves it out of that list too).
    if (game.kind !== "fal" && me && playerOf(game, me) && !this.mineIDs.includes(game.id)) this.mineIDs.unshift(game.id);
    if (game.kind === "fal" && game.falPath) this.fals.set(game.id, this.fal(game.id).open(game.falPath));
  }

  private nextTick(): number {
    this.tick += 1;
    return this.tick;
  }

  private changed(): void {
    this.set(this.snapshot() + 1);
  }

  /** Signed out: nothing of the account stays in memory. */
  reset(): void {
    this.games.clear();
    this.mineIDs = [];
    this.duels.clear();
    this.fals.clear();
    this.mineAsked = false;
    this.mineLoaded = false;
    this.changed();
  }
}
