import type { ReactNode } from "react";
import { APP_STORE_ID, WEBAPP_URL } from "../../lib/config";
import { frameJsonLd } from "../../lib/home/jsonld";
import type { Doc, Lang } from "../../lib/site";
import { Footer } from "./Footer";
import { Header, type Current } from "./Header";
import { JsonLd } from "./JsonLd";
import { StoreButton } from "./StoreButton";
import { WebButton } from "./WebButton";

/**
 * The phone's install bar. `webHref` is where its web button goes (the web app's home by default). With `note` (a poem's «توی اپ نگهش دار») and an App Store id,
 * the bar is the note and the store button; without the id it keeps the web button, which then points to the page's twin in the web app.
 */
export type Bar = { webHref?: string; webLabel?: string; note?: { title: string; sub: string } };

/** What every public page sits in: the header, the footer and the site's structured data. `bottomBar` adds the phone's install bar. */
export function Frame({ lang = "fa", doc = "", current = "", bottomBar = false, children }: { lang?: Lang; doc?: Doc; current?: Current; bottomBar?: boolean | Bar; children: ReactNode }) {
  const bar: Bar | false = bottomBar === true ? {} : bottomBar;
  return (
    <div className={bar ? "s-site s-has-bar" : "s-site"}>
      <JsonLd data={frameJsonLd()} />
      <Header lang={lang} current={current} />
      <main>{children}</main>
      <Footer lang={lang} doc={doc} />
      {bar && <InstallBar {...bar} />}
    </div>
  );
}

function InstallBar({ webHref = WEBAPP_URL, webLabel = "روی وب", note }: Bar) {
  if (note && APP_STORE_ID) {
    return (
      <div className="s-bar s-bar-note">
        <span>
          <b>{note.title}</b>
          <small>{note.sub}</small>
        </span>
        <StoreButton small />
      </div>
    );
  }
  return (
    <div className="s-bar">
      <StoreButton small />
      <WebButton href={webHref} small>
        {webLabel}
      </WebButton>
    </div>
  );
}
