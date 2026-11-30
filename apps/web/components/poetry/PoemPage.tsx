import { WEBAPP_URL } from "../../lib/config";
import { persianNumber } from "../../lib/persian";
import { breadcrumbs, ganjoorPage, poemJsonLd } from "../../lib/poetry/jsonld";
import type { PoemView, Row } from "../../lib/poetry/pages";
import { cleanText, plainRhythm, shortTitle } from "../../lib/poetry/text";
import { ChevronIcon } from "../site/icons";
import { Frame } from "../site/Frame";
import { GameIcon } from "../site/GameIcon";
import { JsonLd } from "../site/JsonLd";
import { PhoneShot } from "../site/PhoneShot";
import { StoreButton } from "../site/StoreButton";
import { WebButton } from "../site/WebButton";
import { SectionHead } from "../home/SectionHead";
import { Couplets } from "./Couplets";
import { Crumbs } from "./Crumbs";
import { Player } from "./Player";

/** A poem: the title, the facts, the recitation, the couplets with their meanings, the summary, the neighbours and the side cards. */
export function PoemPage({ view }: { view: PoemView }) {
  const { poem, poet } = view;
  const short = shortTitle(poem.title);
  const first = poem.couplets[0];
  const appPath = `${WEBAPP_URL}/poem${poem.path}`;
  const hasMeanings = poem.couplets.some((c) => c.meaning);
  const chips = [
    `${persianNumber(poem.couplets.length)} بیت`,
    ...(poem.rhythm ? [`وزن: ${plainRhythm(poem.rhythm)}`] : []),
    ...(view.recited ? ["خوانش داره"] : []),
    ...(hasMeanings ? ["معنی بیت به بیت"] : []),
  ];
  return (
    <Frame current="poets" bottomBar={{ webHref: appPath, webLabel: "روی وب بخون", note: { title: "توی اپ نگهش دار", sub: "بیت‌هات توی دیوانت می‌مونه" } }}>
      <JsonLd data={[...poemJsonLd(view), breadcrumbs(view.crumbs, poem.path)]} />
      <Crumbs items={view.crumbs} />
      <div className="s-wrap s-poem-grid">
        <div className="s-poem-main">
          <h1 className="s-poem-h1">
            {short} {poet.nickname}
            {first && (
              <span lang="fa" className="s-poem-sub">
                {cleanText(first.m1)}
              </span>
            )}
          </h1>
          <ul className="s-pchips">
            {chips.map((chip) => (
              <li key={chip}>{chip}</li>
            ))}
          </ul>
          <Player poemId={poem.id} label={`خوانش این ${view.genre}`} />
          <Couplets couplets={poem.couplets} />
          <p className="s-source">
            متن و خوانش از <a href={ganjoorPage(poem.path)} rel="noopener">گنجور</a>
          </p>
          {poem.summary && (
            <section className="s-card s-summary" aria-labelledby="summary-h">
              <h2 id="summary-h">{`درباره‌ی این ${view.genre}`}</h2>
              <p>{cleanText(poem.summary)}</p>
              <small>خلاصه از گنجور{poem.summaryAi ? " · نوشته‌شده با کمک هوش مصنوعی" : ""}</small>
            </section>
          )}
          {(view.prev || view.next) && (
            <nav className="s-pager" aria-label="شعر قبلی و بعدی">
              {view.prev ? <Neighbour row={view.prev} dir="prev" /> : <span />}
              {view.next ? <Neighbour row={view.next} dir="next" /> : <span />}
            </nav>
          )}
        </div>
        <aside className="s-poem-side">
          <div className="s-card s-side-app">
            <h2>{`این ${view.genre}، توی یه بیت`}</h2>
            <p>بیتش رو نگه دار، با دوستت بفرست، یا باهاش بازی کن.</p>
            <PhoneShot name="PoemText" className="s-side-phone" sizes="150px" />
            <div className="s-side-buttons">
              <StoreButton />
              <WebButton href={appPath} small>
                روی وب بخون
              </WebButton>
            </div>
          </div>
          <a className="s-side-card s-side-fire" href={`${WEBAPP_URL}/games/jigsaw?poem=${poem.path}`}>
            <GameIcon game="jigsaw" />
            <span>
              <b>{`بازی با این ${view.genre}`}</b>
              <small>جورچین بیت، روی وب</small>
            </span>
          </a>
          {poet.slug === "hafez" && (
            <a className="s-side-card s-side-amber" href="/fal">
              <span className="s-side-fal" aria-hidden="true">
                <Nabat />
              </span>
              <span>
                <b>فال حافظ بگیر</b>
                <small>نیت کن، نگه دار</small>
              </span>
            </a>
          )}
        </aside>
      </div>
      {view.related.length > 0 && (
        <section className="s-section s-wrap" aria-labelledby="related-h">
          <SectionHead id="related-h" title={view.relatedLabel} link={{ href: view.parent.path, label: `همه‌ی ${view.parent.title}` }} />
          <ol className="s-top s-plist">
            {view.related.map((row) => (
              <li key={row.path}>
                <a className="s-card" href={row.path}>
                  <b>{row.label}</b>
                  <span lang="fa">{row.first}</span>
                  <ChevronIcon />
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}
    </Frame>
  );
}

/** شاخ نبات, the fal's candy stick (design/canvas/emptyart.py `nabat`): a brown stick with crystals of rock candy round it. */
function Nabat() {
  const crystals = [
    [22, 9, 11, 30, "#FFD36B"],
    [34, 13, 12, 55, "#F7B731"],
    [20, 23, 13, 40, "#FFE49A"],
    [35, 28, 11, 65, "#E89B0B"],
    [24, 38, 12, 25, "#FFC94A"],
    [35, 43, 10, 50, "#FFD36B"],
  ] as const;
  return (
    <svg width="34" height="46" viewBox="12 2 36 56" aria-hidden="true">
      <rect x="28" y="4" width="4" height="52" rx="2" fill="#B9803A" />
      {crystals.map(([x, y, size, turn, fill]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={size} height={size} rx="3" fill={fill} transform={`rotate(${turn} ${x + size / 2} ${y + size / 2})`} />
      ))}
    </svg>
  );
}

function Neighbour({ row, dir }: { row: Row; dir: "prev" | "next" }) {
  return (
    <a className="s-card s-neighbour" href={row.path} rel={dir}>
      <small>{dir === "prev" ? `${row.label} →` : `← ${row.label}`}</small>
      {row.first && <span lang="fa">{cleanText(row.first)}</span>}
    </a>
  );
}
