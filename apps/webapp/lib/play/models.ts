import type { components } from "../api/schema";

// The games-with-friends part of the contract (`packages/api/openapi.json`): games, their players, couplets and rounds, and challenges (Play/FriendGame.swift).
type Schemas = components["schemas"];

export type GamePlayer = Schemas["GamePlayer"];
/** `MoshMove`: one couplet played in مشاعره. */
export type MoshMove = Schemas["MoshMove"];
/** `DuelRoundResult`: a round of a finished رودررو, with the couplet and its meaning. `poet` is the poet's slug. */
export type DuelResult = Schemas["DuelRoundResult"];
/** The three kinds of question in رودررو: مصراع دوم, حدس شاعر, از کدوم کتاب؟ */
export type DuelKind = DuelResult["type"];
/** The games this page plays with a friend. The فال دونفره is one too, but `GET /v1/me/games` leaves it out unless asked, and the page never asks: it is not a game of the بازی tab. */
export type GameKind = "mosh" | "duel" | "fal";
/** The two games the lobby makes (and the بازی tab lists): everything but the فال دونفره. */
export type LobbyKind = Exclude<GameKind, "fal">;
export type GameStatus = Schemas["GameSummary"]["status"];
export type EndReason = NonNullable<Schemas["GameSummary"]["endReason"]>;
/** `Game` (and `GameSummary`, which has no moves or rounds: they are empty here). */
export type FriendGame = Omit<Schemas["GameSummary"], "turn" | "kind" | "falPath"> & { kind: GameKind; turn: NonNullable<Schemas["GameSummary"]["turn"]> | null; moves: MoshMove[]; rounds: DuelResult[]; /** A فال دونفره that was opened: the ghazal both were given. */ falPath?: string | null };
export type GameCreated = Omit<Schemas["GameCreated"], "game"> & { game: FriendGame };
/** What `POST /v1/games/<id>/invite` says: who got the card and who was skipped (with the reason). */
export type GameInvited = Schemas["GameInvited"];
export type GameScore = { username: string; score: number };

/** The two games that are challenges: the same ten couplets for each player. */
export type ChallengeGame = Schemas["Challenge"]["game"];
export type Challenge = Schemas["Challenge"];
export type ChallengeCreated = Schemas["ChallengeCreated"];
/** The result inside a live `challenge.result` event. */
export type ChallengeLiveResult = { name: string; username: string | null; score: number; seconds: number };

/** The game as the page keeps it, from what the server says (a list's games have no couplets or rounds). */
export function gameOf(wire: Schemas["GameSummary"] & { moves?: MoshMove[]; rounds?: DuelResult[] }): FriendGame {
  return { ...wire, kind: wire.kind as GameKind, turn: wire.turn ?? null, moves: wire.moves ?? [], rounds: wire.rounds ?? [] };
}

/** The name shown: the display name, else the username. */
export const playerName = (player: Pick<GamePlayer, "username" | "displayName">): string => (player.displayName?.trim() ? player.displayName : player.username);

export const playerOf = (game: FriendGame, username: string): GamePlayer | undefined => game.players.find((player) => player.username === username);

/** The other player, undefined while nobody has joined. */
export const otherThan = (game: FriendGame, username: string): GamePlayer | undefined => game.players.find((player) => player.username !== username);
