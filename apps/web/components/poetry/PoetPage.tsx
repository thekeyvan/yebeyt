import { Fragment } from "react";
import { WEBAPP_URL } from "../../lib/config";
import { persianNumber } from "../../lib/persian";
import { library } from "../../lib/poetry/catalog";
import { HAFEZ_HERO, HAFEZ_WHY_TITLE } from "../../lib/poetry/hafez";
import { poetIntro } from "../../lib/poetry/intros";
import { breadcrumbs, ganjoorPage, personJsonLd } from "../../lib/poetry/jsonld";
import type { PoetView } from "../../lib/poetry/pages";
import { Frame } from "../site/Frame";
import { GameIcon } from "../site/GameIcon";
import { JsonLd } from "../site/JsonLd";
import { PoetFace } from "../site/PoetFace";
import { StoreButton } from "../site/StoreButton";
import { WebButton } from "../site/WebButton";
import { SectionHead } from "../home/SectionHead";
import { ChevronIcon } from "../site/icons";
import { Crumbs } from "./Crumbs";
import { RowTags } from "./RowTags";

const crumbsOf = (view: PoetView) => [{ name: "یه بیت", href: "/" }, { name: "شاعرها", href: "/poets" }, { name: view.poet.nickname }];

/** «حافظ شیرازی · شیراز · ۷۲۶ تا ۷۹۲ قمری», leaving out what we do not have. */
function identity(view: PoetView): string {
  const { poet, lib } = view;
  const years = poet.birthYear && poet.deathYear ? `${persianNumber(poet.birthYear)} تا ${persianNumber(poet.deathYear)} قمری` : "";
  return [poet.name, lib?.city, years].filter(Boolean).join(" · ");
}

export function PoetPage({ view }: { view: PoetView }) {
  const { poet, lib, color, isHafez } = view;
  const face = lib ?? { slug: poet.slug, name: poet.nickname, color };
  const crumbs = crumbsOf(view);
  return (
    <Frame current="poets" bottomBar>
      <JsonLd data={[personJsonLd(view), breadcrumbs(crumbs, `/${poet.slug}`)]} />
      <Crumbs items={crumbs} />
      <section className="s-wrap">
        <div className={`s-phero s-tone-${color}`}>
          <PoetFace poet={face} className="s-face-xl" />
          <div className="s-phero-text">
            {lib?.tag && <span className="s-chip-amber">{lib.tag}</span>}
            <h1>{poet.nickname}</h1>
            <p className="s-phero-line">{identity(view)}</p>
            {isHafez && <p className="s-phero-about">{HAFEZ_HERO}</p>}
            <div className="s-buttons">
              {isHafez && (
                <a className="s-btn s-btn-small s-web s-web-amber" href="/fal">
                  فال حافظ بگیر
                </a>
              )}
              {view.game && (
                <WebButton href={`${WEBAPP_URL}/games/misra?poet=${poet.slug}`} tone="white" small>
                  {`بازی با بیت‌های ${poet.nickname}`}
                </WebButton>
              )}
            </div>
          </div>
        </div>
      </section>
      <Books view={view} />
      {view.popular && (
        <section className="s-section s-wrap" aria-labelledby="popular-h">
          <SectionHead
            id="popular-h"
            title={`${view.popular.genre}‌های پرخواننده‌ی ${poet.nickname}`}
            sub="به ترتیب خوانش‌ها در گنجور"
            link={view.popular.all && { href: view.popular.all.path, label: view.popular.all.label }}
          />
          <ol className="s-top s-plist">
            {view.popular.rows.map((row) => (
              <li key={row.path}>
                <a className="s-card" href={row.path}>
                  <b>{row.label}</b>
                  <span lang="fa">{row.first}</span>
                  <RowTags row={row} />
                  <ChevronIcon />
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}
      {view.loose.length > 0 && (
        <section className="s-section s-wrap" aria-labelledby="loose-h">
          <SectionHead id="loose-h" title="شعرهای دیگه" />
          <ul className="s-chips">
            {view.loose.map((poem) => (
              <li key={poem.path}>
                <a href={poem.path}>
                  <b lang="fa">{poem.title}</b>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="s-section s-wrap s-about-grid">
        <About view={view} />
        {view.game && <GameCard view={view} />}
      </section>
      <section className="s-section s-wrap" aria-labelledby="others-h">
        <SectionHead id="others-h" title="شاعرهای دیگه" link={{ href: "/poets", label: `همه‌ی ${persianNumber(library().poets.length)} شاعر` }} />
        <ul className="s-poets s-poets-six">
          {view.others.map((other) => (
            <li key={other.slug}>
              <a href={`/${other.slug}`}>
                <PoetFace poet={other} />
                <span>{other.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </Frame>
  );
}

function Books({ view }: { view: PoetView }) {
  if (view.books.length === 0 && view.moreChips.length === 0) return null;
  const name = view.poet.nickname;
  return (
    <section className="s-section s-wrap" aria-labelledby="books-h">
      <SectionHead id="books-h" title={`کتاب‌های ${name}`} />
      {view.books.map((book) => (
        <div key={book.path} className="s-card s-book-card">
          <span className={`s-book-cover s-tone-${book.color}`} aria-hidden="true">
            {book.title}
          </span>
          <div>
            <h3>
              <a href={book.path}>{book.title}</a>
            </h3>
            <p>{book.blurb}</p>
            {book.chips.length > 0 && (
              <ul className="s-chips">
                {book.chips.map((chip) => (
                  <li key={chip.path}>
                    <a href={chip.path}>
                      <b>{chip.title}</b>
                      {chip.count && <small>{chip.count}</small>}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ))}
      {view.moreChips.length > 0 && (
        <ul className="s-chips">
          {view.moreChips.map((chip) => (
            <li key={chip.path}>
              <a href={chip.path}>
                <b>{chip.title}</b>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** «درباره‌ی …»: our two paragraphs, or Ganjoor's bio for a poet we have not written. */
export function About({ view }: { view: PoetView }) {
  const { poet, isHafez } = view;
  const intro = poetIntro(poet.slug);
  const paragraphs = intro ?? poet.bio.split("\n").filter(Boolean);
  return (
    <article className="s-card s-about">
      <h2>{`درباره‌ی ${poet.nickname}`}</h2>
      {paragraphs.map((paragraph, i) => (
        <Fragment key={i}>
          {isHafez && intro && i === 1 && <h3>{HAFEZ_WHY_TITLE}</h3>}
          <p>{paragraph}</p>
        </Fragment>
      ))}
      <a className="s-about-link" href={ganjoorPage(`/${poet.slug}`)} rel="noopener">
        زندگی‌نامه‌ی کامل از گنجور ←
      </a>
    </article>
  );
}

function GameCard({ view }: { view: PoetView }) {
  const name = view.poet.nickname;
  return (
    <div className="s-gamecard">
      <span className="s-gamecard-icons" aria-hidden="true">
        <GameIcon game="misra" />
        <GameIcon game="poet" />
      </span>
      <h2>{`بازی با بیت‌های ${name}`}</h2>
      <p>{`۱۰ بیت از ${name}: مصراع دوم رو پیدا کن. یه دقیقه طول می‌کشه.`}</p>
      <div className="s-buttons">
        <WebButton href={`${WEBAPP_URL}/games/misra?poet=${view.poet.slug}`} small>
          روی وب بازی کن
        </WebButton>
        <StoreButton small />
      </div>
    </div>
  );
}
