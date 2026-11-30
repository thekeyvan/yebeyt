import { allPoets, library } from "../../lib/poetry/catalog";
import { persianNumber } from "../../lib/persian";
import { Frame } from "../site/Frame";
import { PoetFace } from "../site/PoetFace";
import { Crumbs } from "./Crumbs";

const crumbs = [{ name: "یه بیت", href: "/" }, { name: "شاعرها" }];

/** `/poets`: the poets of the library as cards, then every other poet of Ganjoor as links. */
export function PoetsPage() {
  const featured = library().poets;
  const slugs = new Set(featured.map((p) => p.slug));
  const others = allPoets().filter((p) => !slugs.has(p.slug)).sort((a, b) => a.nickname.localeCompare(b.nickname, "fa"));
  return (
    <Frame current="poets">
      <Crumbs items={crumbs} />
      <section className="s-section s-wrap" aria-labelledby="poets-h">
        <h1 id="poets-h" className="s-h1">
          شاعرها
        </h1>
        <p className="s-lead">دیوان {persianNumber(featured.length)} شاعر، با متن کامل، معنی و خوانش.</p>
        <ul className="s-pcards">
          {featured.map((poet) => (
            <li key={poet.slug}>
              <a className="s-card" href={`/${poet.slug}`}>
                <PoetFace poet={poet} className="s-face-lg" />
                <b>{poet.name}</b>
                <span>{poet.tag}</span>
                <small>{poet.century}</small>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section className="s-section s-wrap" aria-labelledby="others-h">
        <h2 id="others-h" className="s-h2">
          شاعرهای دیگه
        </h2>
        <ul className="s-plinks">
          {others.map((poet) => (
            <li key={poet.slug}>
              <a href={`/${poet.slug}`}>{poet.nickname}</a>
            </li>
          ))}
        </ul>
      </section>
    </Frame>
  );
}
