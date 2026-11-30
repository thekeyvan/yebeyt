import { APP_STORE_ID } from "../../lib/config";
import { GAMES_LEAD, gamesFaq } from "../../lib/games/copy";
import { todayPuzzle } from "../../lib/games/today";
import { ghazalCount } from "../../lib/fal/entry";
import { faqJsonLd } from "../../lib/home/jsonld";
import { breadcrumbs } from "../../lib/poetry/jsonld";
import type { Crumb } from "../../lib/poetry/pages";
import { SectionHead } from "../home/SectionHead";
import { Crumbs } from "../poetry/Crumbs";
import { Faq } from "../site/Faq";
import { Frame } from "../site/Frame";
import { JsonLd } from "../site/JsonLd";
import { DailyCard } from "./DailyCard";
import { GameGrid } from "./GameGrid";
import { MoshBand } from "./MoshBand";

const CRUMBS: Crumb[] = [{ name: "یه بیت", href: "/" }, { name: "بازی‌ها" }];

/** /games (the SiteGames board): today's puzzle, the nine games, the مشاعره band and the questions. */
export function GamesPage({ storeId = APP_STORE_ID, date }: { storeId?: string; date?: Date }) {
  const puzzle = todayPuzzle(date);
  const faq = gamesFaq(storeId, ghazalCount());
  return (
    <Frame current="games" bottomBar>
      <JsonLd data={[breadcrumbs(CRUMBS, "/games"), faqJsonLd(faq)]} />
      <Crumbs items={CRUMBS} />
      <section className="s-section s-wrap s-games-top" aria-labelledby="games-h">
        <h1 id="games-h" className="s-h1">
          بازی با شعر
        </h1>
        <p className="s-lead s-games-lead">{GAMES_LEAD}</p>
        {puzzle && <DailyCard puzzle={puzzle} />}
      </section>
      <section className="s-section s-wrap" aria-labelledby="all-h">
        <SectionHead id="all-h" title="همه‌ی بازی‌ها" />
        <GameGrid />
      </section>
      <MoshBand storeId={storeId} />
      <section className="s-section s-section-narrow s-wrap" aria-labelledby="faq-h">
        <SectionHead id="faq-h" title="سؤال‌های رایج" />
        <Faq items={faq} />
      </section>
    </Frame>
  );
}
