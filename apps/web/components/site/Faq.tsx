import type { Faq as FaqItem } from "../../lib/home/copy";
import { DownIcon } from "./icons";

/** Questions and answers as <details>: they open and close without JavaScript, and every answer is in the HTML. */
export function Faq({ items }: { items: readonly FaqItem[] }) {
  return (
    <div className="s-faq">
      {items.map(({ q, a }, i) => (
        <details key={q} open={i === 0}>
          <summary>
            <h3>{q}</h3>
            <DownIcon />
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
