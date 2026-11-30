import type { ReactNode } from "react";
import { WEBAPP_URL } from "../../lib/config";
import { frameJsonLd } from "../../lib/home/jsonld";
import type { Doc, Lang } from "../../lib/site";
import { Footer } from "./Footer";
import { Header, type Current } from "./Header";
import { JsonLd } from "./JsonLd";
import { StoreButton } from "./StoreButton";
import { WebButton } from "./WebButton";

/** What every public page sits in: the header, the footer and the site's structured data. `bottomBar` adds the phone's install bar. */
export function Frame({ lang = "fa", doc = "", current = "", bottomBar = false, children }: { lang?: Lang; doc?: Doc; current?: Current; bottomBar?: boolean; children: ReactNode }) {
  return (
    <div className={bottomBar ? "s-site s-has-bar" : "s-site"}>
      <JsonLd data={frameJsonLd()} />
      <Header lang={lang} current={current} />
      <main>{children}</main>
      <Footer lang={lang} doc={doc} />
      {bottomBar && (
        <div className="s-bar">
          <StoreButton small />
          <WebButton href={WEBAPP_URL} small>
            روی وب
          </WebButton>
        </div>
      )}
    </div>
  );
}
