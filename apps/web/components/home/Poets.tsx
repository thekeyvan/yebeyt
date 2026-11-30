import { persianNumber } from "../../lib/persian";
import type { LibraryPoet } from "../../lib/home/types";
import { PoetFace } from "../site/PoetFace";
import { SectionHead } from "./SectionHead";

export function Poets({ poets, total }: { poets: LibraryPoet[]; total: number }) {
  return (
    <section className="s-section s-wrap" aria-labelledby="poets-title">
      <SectionHead id="poets-title" title="شاعرها" sub="دیوان کامل، با معنی و خوانش" link={{ href: "/poets", label: `همه‌ی ${persianNumber(total)} شاعر` }} />
      <ul className="s-poets">
        {poets.map((poet) => (
          <li key={poet.slug}>
            <a href={`/${poet.slug}`}>
              <PoetFace poet={poet} />
              <span>{poet.name}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
