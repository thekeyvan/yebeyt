import { GamesPage } from "../../../components/games/GamesPage";
import { GAMES_DESCRIPTION, GAMES_TITLE } from "../../../lib/games/copy";
import { page } from "../../../lib/poetry/seo";

/** Today's puzzle changes at Tehran midnight; the page is made again at most an hour later. */
export const revalidate = 3600;

export const metadata = page("/games", GAMES_TITLE, GAMES_DESCRIPTION);

export default function Games() {
  return <GamesPage />;
}
