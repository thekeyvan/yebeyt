import type { ReactNode } from "react";
import type { Doc, Lang } from "../lib/site";
import { Frame } from "./site/Frame";

/** A page of text (privacy, terms, support) in one language, in the site's frame; the footer links to the same page in the other. */
export function DocPage({ lang, doc, children }: { lang: Lang; doc: Doc; children: ReactNode }) {
  return (
    <Frame lang={lang} doc={doc}>
      <article className={lang === "en" ? "doc card en" : "doc card"}>{children}</article>
    </Frame>
  );
}
