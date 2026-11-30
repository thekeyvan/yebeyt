import { isUsername } from "../api/proxy";
import { isGameId } from "../play/routes";

type Query = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/** What opens a فال دونفره by its address: `/fal/pair?game=<id>&with=sara.ghazal` (a game that exists, an invitation or a link game; and the friend it is with). */
export type FalPairAddress = { gameId?: string; friend?: string };

export function falPairURL({ gameId, friend }: FalPairAddress = {}): string {
  const query = new URLSearchParams();
  if (gameId) query.set("game", gameId);
  if (friend) query.set("with", friend);
  return query.size > 0 ? `/fal/pair?${query}` : "/fal/pair";
}

/** The pair an address asks for; anything that is not a game id or a username is left out. */
export function parseFalPair(query: Query): FalPairAddress {
  const gameId = first(query.game);
  const friend = first(query.with);
  return { ...(gameId !== undefined && isGameId(gameId) && { gameId }), ...(friend !== undefined && isUsername(friend) && { friend }) };
}

/** The result of a fal by its address: `/fal/result?path=/hafez/ghazal/sh255&day=2026-11-23` (the chat card's «ببین»). */
export type FalResultAddress = { path: string; date?: string };

export function falResultURL(path: string, date?: string): string {
  const query = new URLSearchParams({ path });
  if (date) query.set("day", date);
  return `/fal/result?${query}`;
}

/** The result an address asks for: a ghazal of the main section of Hafez, and a day as `yyyy-mm-dd`; anything else is none. */
export function parseFalResult(query: Query): FalResultAddress | undefined {
  const path = first(query.path);
  const day = first(query.day);
  if (path === undefined || !/^\/hafez\/ghazal\/sh\d{1,4}$/.test(path)) return undefined;
  return { path, ...(day !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(day) && { date: day }) };
}
