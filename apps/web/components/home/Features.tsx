import { features } from "../../lib/home/copy";
import { ChevronIcon } from "../site/icons";
import { PhoneShot } from "../site/PhoneShot";
import { SectionHead } from "./SectionHead";

export function Features({ poets, books }: { poets: number; books: number }) {
  return (
    <section className="s-section s-wrap" aria-labelledby="features-title">
      <SectionHead id="features-title" title="چهار کار با یه بیت" />
      <div className="s-features">
        {features(poets, books).map(({ title, line, link, href, color, shot }) => (
          <a key={title} className={`s-feature s-feature-${color}`} href={href}>
            <h3>{title}</h3>
            <p>{line}</p>
            <span className="s-feature-link">
              {link} <ChevronIcon />
            </span>
            <PhoneShot name={shot} className="s-feature-phone" sizes="210px" />
          </a>
        ))}
      </div>
    </section>
  );
}
