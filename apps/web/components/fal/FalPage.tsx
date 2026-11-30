import { APP_STORE_ID } from "../../lib/config";
import { FAL_STEPS, falFaq } from "../../lib/fal/copy";
import { ghazalCount } from "../../lib/fal/entry";
import { faqJsonLd } from "../../lib/home/jsonld";
import { hafezMostRead } from "../../lib/home/mostRead";
import { breadcrumbs } from "../../lib/poetry/jsonld";
import type { Crumb } from "../../lib/poetry/pages";
import { MostRead } from "../home/MostRead";
import { SectionHead } from "../home/SectionHead";
import { Crumbs } from "../poetry/Crumbs";
import { Faq } from "../site/Faq";
import { Frame } from "../site/Frame";
import { JsonLd } from "../site/JsonLd";
import { PhoneShot } from "../site/PhoneShot";
import { AppCta } from "./AppCta";
import { FalPlayer } from "./FalPlayer";

const CRUMBS: Crumb[] = [{ name: "یه بیت", href: "/" }, { name: "فال حافظ" }];

/** /fal (the SiteFal and SiteFalM boards): the fal played on the page, how it works, the pair fal in the app, famous ghazals, questions. */
export function FalPage({ storeId = APP_STORE_ID }: { storeId?: string }) {
  const count = ghazalCount();
  const faq = falFaq(count);
  return (
    <Frame current="fal">
      <JsonLd data={[breadcrumbs(CRUMBS, "/fal"), faqJsonLd(faq)]} />
      <Crumbs items={CRUMBS} />
      <div className="s-wrap s-fal-top">
        <FalPlayer count={count} storeId={storeId} />
      </div>
      <section className="s-section s-wrap" aria-labelledby="steps-h">
        <SectionHead id="steps-h" title="فال حافظ چطوری گرفته می‌شه؟" />
        <ol className="s-fal-steps">
          {FAL_STEPS.map(({ n, title, body, color }) => (
            <li key={n} className="s-card">
              <span className={`s-fal-num s-tone-${color}`} aria-hidden="true">
                {n}
              </span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="s-wrap s-fal-pair" aria-labelledby="pair-h">
        <div>
          <div className="s-fal-pair-text">
            <h2 id="pair-h">فال دونفره، توی اپ</h2>
            <p>با یه دوست با هم نگه دارید؛ یه غزل برای هر دوتون. فال‌هات هم روی گوشیت می‌مونه.</p>
            <AppCta storeId={storeId} />
          </div>
          <PhoneShot name="FalPair" className="s-fal-pair-phone" sizes="200px" />
        </div>
      </section>
      <MostRead items={hafezMostRead().top} total={count} title="غزل‌های معروف حافظ" />
      <section className="s-section s-section-narrow s-wrap s-fal-faq" aria-labelledby="faq-h">
        <SectionHead id="faq-h" title="درباره‌ی فال حافظ" />
        <Faq items={faq} />
      </section>
    </Frame>
  );
}
