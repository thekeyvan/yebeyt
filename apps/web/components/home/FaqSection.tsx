import type { Faq as FaqItem } from "../../lib/home/copy";
import { Faq } from "../site/Faq";
import { SectionHead } from "./SectionHead";

export function FaqSection({ items }: { items: readonly FaqItem[] }) {
  return (
    <section className="s-section s-section-narrow s-wrap" aria-labelledby="faq-title">
      <SectionHead id="faq-title" title="سؤال‌های رایج" />
      <Faq items={items} />
    </section>
  );
}
