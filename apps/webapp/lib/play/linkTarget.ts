import { falPairURL } from "../fal/routes";
import type { FriendGame } from "./models";
import { gameURL } from "./routes";

/** Where a game joined by its link opens: مشاعره, رودررو, or the two rings of the فال دونفره. */
export const openedGameURL = (game: FriendGame): string => (game.kind === "fal" ? falPairURL({ gameId: game.id }) : gameURL(game.kind, game.id));
