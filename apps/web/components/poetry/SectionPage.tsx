import { persianNumber } from "../../lib/persian";
import { breadcrumbs } from "../../lib/poetry/jsonld";
import type { SectionView } from "../../lib/poetry/pages";
import { Frame } from "../site/Frame";
import { JsonLd } from "../site/JsonLd";
import { ChevronIcon } from "../site/icons";
import { Crumbs } from "./Crumbs";
import { RowTags } from "./RowTags";

/** A category of Ganjoor: its sub-sections as chips and every poem as a row, all in the HTML. */
export function SectionPage({ view }: { view: SectionView }) {
  return (
    <Frame current="poets" bottomBar>
      <JsonLd data={breadcrumbs(view.crumbs, view.path)} />
      <Crumbs items={view.crumbs} />
      <section className="s-section s-wrap" aria-labelledby="section-h">
        <div>
          <h1 id="section-h" className="s-h1">
            {view.title}
          </h1>
          {view.count > 0 && (
            <p className="s-lead">
              {persianNumber(view.count)} {view.unit}، با متن کامل
            </p>
          )}
        </div>
        {view.children.length > 0 && (
          <ul className="s-chips">
            {view.children.map((child) => (
              <li key={child.path}>
                <a href={child.path}>
                  <b>{child.title}</b>
                </a>
              </li>
            ))}
          </ul>
        )}
        {view.rows.length > 0 && (
          <ol className="s-top s-plist s-rows">
            {view.rows.map((row) => (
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
        )}
      </section>
    </Frame>
  );
}
