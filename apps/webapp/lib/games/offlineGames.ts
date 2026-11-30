import type { GameKind, PlayableKind } from "./kinds";

/** The games that need nothing from the network, other than `besides` (جورچین, حدس شاعر, مصراع دوم; from کتاب the first three): what a game that did not open offers. */
export function offlineGames(besides: GameKind): PlayableKind[] {
  return (["jigsaw", "poet", "misra", "book"] as const).filter((kind) => kind !== besides).slice(0, 3);
}
