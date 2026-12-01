import { GamesPage } from "../../../components/games/GamesPage";
import { GAMES_DESCRIPTION, GAMES_TITLE } from "../../../lib/games/copy";
import { GAMES_SHARE } from "../../../lib/share";
import { page } from "../../../lib/poetry/seo";

/** Rendered per request, as the home is: today's puzzle changes at Tehran midnight and must never be the build's or an expired page's. */
export const dynamic = "force-dynamic";

export const metadata = page("/games", GAMES_TITLE, GAMES_DESCRIPTION, "website", GAMES_SHARE);

export default function Games() {
  return <GamesPage />;
}
