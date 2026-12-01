import { webApp } from "../../lib/home/games";
import type { DeckCouplet, LibraryPoet } from "../../lib/home/types";
import { PoetFace } from "../site/PoetFace";

/** «بیت امروز»: the couplet, its poet and three small buttons; the meaning opens in place and is in the HTML. */
export function Today({ couplet, poet, dateLine }: { couplet: DeckCouplet; poet: LibraryPoet; dateLine: string }) {
  const game = webApp(`/games/jigsaw?poem=${couplet.poem}&c=${couplet.index}`);
  return (
    <section className="s-today s-wrap" aria-labelledby="today-title">
      <div className="s-card s-today-card">
        <p className="s-today-date">
          <span id="today-title" className="s-chip-amber">
            بیت امروز
          </span>
          {dateLine} · هر روز یه بیت تازه
        </p>
        <p className="s-today-poem" lang="fa">
          {couplet.m1}
          <br />
          {couplet.m2}
        </p>
        <a className="s-today-poet" href={`/${poet.slug}`}>
          <PoetFace poet={poet} />
          <b>{poet.name}</b>
        </a>
        <div className="s-today-actions">
          <a className="s-act s-act-lapis" href={couplet.poem}>
            {/(^|\/)ghazal/.test(couplet.poem) ? "کل غزل" : "کل شعر"}
          </a>
          <a className="s-act s-act-fire" href={game} data-umami-event="web-play">
            بازی با این بیت
          </a>
          {couplet.meaning && (
            <details className="s-meaning">
              <summary className="s-act s-act-ink">معنی</summary>
              <p>{couplet.meaning}</p>
              {couplet.ai && <small>با کمک هوش مصنوعی</small>}
            </details>
          )}
        </div>
      </div>
    </section>
  );
}
