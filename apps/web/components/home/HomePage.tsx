import { APP_STORE_ID } from "../../lib/config";
import { faqItems } from "../../lib/home/copy";
import { appJsonLd, faqJsonLd } from "../../lib/home/jsonld";
import { loadHome } from "../../lib/home/load";
import { Frame } from "../site/Frame";
import { JsonLd } from "../site/JsonLd";
import { Download } from "./Download";
import { FalBand } from "./FalBand";
import { FaqSection } from "./FaqSection";
import { Features } from "./Features";
import { Games } from "./Games";
import { Hero } from "./Hero";
import { MostRead } from "./MostRead";
import { Poets } from "./Poets";
import { Today } from "./Today";

/** The home page of yebeyt.com (the SiteHome and SiteHomeM boards). */
export function HomePage({ storeId = APP_STORE_ID, date }: { storeId?: string; date?: Date }) {
  const home = loadHome(date);
  const faq = faqItems(storeId, home.mostRead.total);
  return (
    <Frame bottomBar>
      <JsonLd data={appJsonLd(storeId)} />
      <JsonLd data={faqJsonLd(faq)} />
      <Hero storeId={storeId} />
      <Today couplet={home.couplet} poet={home.poet} dateLine={home.dateLine} />
      <Features poets={home.poetCount} books={home.bookCount} />
      <Poets poets={home.poets} total={home.poetCount} />
      <FalBand />
      <MostRead items={home.mostRead.top} total={home.mostRead.total} />
      <Games storeId={storeId} />
      <Download storeId={storeId} />
      <FaqSection items={faq} />
    </Frame>
  );
}
