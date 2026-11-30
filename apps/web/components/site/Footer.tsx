import { FOOTER_POETS, FOOTER_READ } from "../../lib/home/footer";
import { docPath, type Doc, type Lang } from "../../lib/site";
import { WEBAPP_URL } from "../../lib/config";
import { Logo } from "./Logo";
import { StoreButton } from "./StoreButton";
import { FRAME_TEXT } from "./text";
import { WebButton } from "./WebButton";

/** The dark foot of every page: what it is, the buttons and the links. Persian has three columns (two on a phone), English the last one only. */
export function Footer({ lang = "fa", doc = "" }: { lang?: Lang; doc?: Doc }) {
  const t = FRAME_TEXT[lang];
  const other = lang === "fa" ? "en" : "fa";
  return (
    <footer className="s-footer">
      <div className="s-wrap s-footer-top">
        <div className="s-footer-about">
          <Logo lang={lang} light />
          <p>{t.about}</p>
          <div className="s-buttons">
            <StoreButton dark={false} small />
            <WebButton href={WEBAPP_URL} tone="glass" small>
              {t.web}
            </WebButton>
          </div>
        </div>
        {lang === "fa" && (
          <>
            <nav className="s-footer-col" aria-label={FRAME_TEXT.fa.poets}>
              <h2>{FRAME_TEXT.fa.poets}</h2>
              {FOOTER_POETS.map(({ slug, name }) => (
                <a key={slug} href={`/${slug}`}>
                  {name}
                </a>
              ))}
              <a href="/poets">همه‌ی شاعرها</a>
            </nav>
            <nav className="s-footer-col s-footer-read" aria-label="پرخواننده‌ها">
              <h2>پرخواننده‌ها</h2>
              {FOOTER_READ.map(({ name, href }) => (
                <a key={href} href={href}>
                  {name}
                </a>
              ))}
            </nav>
          </>
        )}
        <nav className="s-footer-col" aria-label={t.brand}>
          <h2>{t.brand}</h2>
          <a href="/games">{t.games}</a>
          <a href={`${docPath(lang, "")}#download`}>{t.downloadApp}</a>
          <a href={docPath(lang, "support")}>{t.support}</a>
          <a href={docPath(lang, "privacy")}>{t.privacy}</a>
          <a href={docPath(lang, "terms")}>{t.terms}</a>
          <a href={docPath(other, doc)} lang={other}>
            {t.otherLang}
          </a>
        </nav>
      </div>
      <div className="s-wrap s-footer-fine">
        <span>
          {t.credit} <a href="https://ganjoor.net">{t.ganjoor}</a>
        </span>
        <span>{t.rights}</span>
        <a href="mailto:hello@yebeyt.com">hello@yebeyt.com</a>
      </div>
    </footer>
  );
}
