import type { Crumb } from "../../lib/poetry/pages";
import { ChevronIcon } from "../site/icons";

/** «یه بیت › شاعرها › حافظ»; the last one is the page itself. The same list is written as BreadcrumbList in the page's JSON-LD. */
export function Crumbs({ items }: { items: readonly Crumb[] }) {
  return (
    <nav className="s-crumbs s-wrap" aria-label="مسیر">
      <ol>
        {items.map((item, i) => (
          <li key={i}>
            {item.href ? <a href={item.href}>{item.name}</a> : <span aria-current="page">{item.name}</span>}
            {i < items.length - 1 && <ChevronIcon />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
