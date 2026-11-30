import type { MostRead as Item } from "../../lib/home/mostRead";
import { persianNumber } from "../../lib/persian";
import { ChevronIcon } from "../site/icons";
import { SectionHead } from "./SectionHead";

export function MostRead({ items, total, title = "غزل‌های پرخواننده‌ی حافظ" }: { items: Item[]; total: number; title?: string }) {
  return (
    <section className="s-section s-wrap" aria-labelledby="top-title">
      <SectionHead id="top-title" title={title} link={{ href: "/hafez/ghazal", label: `همه‌ی ${persianNumber(total)} غزل` }} />
      <ol className="s-top">
        {items.map(({ number, first, path }) => (
          <li key={path}>
            <a className="s-card" href={path}>
              <b>{persianNumber(number)}</b>
              <span lang="fa">{first}</span>
              <ChevronIcon />
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
