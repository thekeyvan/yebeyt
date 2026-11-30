import { WEBAPP_URL } from "../../lib/config";
import { docPath, type Lang } from "../../lib/site";
import { ChevronIcon, MenuIcon, SearchIcon } from "./icons";
import { Logo } from "./Logo";
import { FRAME_TEXT } from "./text";
import { WebButton } from "./WebButton";

export type Current = "fal" | "poets" | "games" | "";

const SEARCH = `${WEBAPP_URL}/explore/search`;

/** The top of every page. On a phone the menu is a <details>, so it opens without JavaScript. The search is the web app's. */
export function Header({ lang = "fa", current = "" }: { lang?: Lang; current?: Current }) {
  const t = FRAME_TEXT[lang];
  const links = [
    { key: "fal", label: t.fal, href: "/fal" },
    { key: "poets", label: t.poets, href: "/poets" },
    { key: "games", label: t.games, href: "/games" },
    { key: "download", label: t.download, href: `${docPath("fa", "")}#download` },
  ] as const;
  return (
    <header className="s-header s-wrap">
      <Logo lang={lang} />
      <nav className="s-nav" aria-label={t.nav}>
        {links.map(({ key, label, href }) => (
          <a key={key} href={href} {...(key === current ? { "aria-current": "page" as const } : {})}>
            {label}
          </a>
        ))}
      </nav>
      <form className="s-search" method="get" action={SEARCH} role="search">
        <SearchIcon />
        <input type="search" name="q" placeholder={t.search} aria-label={t.searchLabel} autoComplete="off" />
      </form>
      <span className="s-header-web">
        <WebButton href={WEBAPP_URL} small>
          {t.openWeb}
        </WebButton>
      </span>
      <a className="s-round s-header-searchlink" href={SEARCH} aria-label={t.searchLabel}>
        <SearchIcon size={20} />
      </a>
      <details className="s-menu">
        <summary className="s-round" aria-label={t.menu}>
          <MenuIcon />
        </summary>
        <div className="s-menu-panel">
          {links.map(({ key, label, href }) => (
            <a key={key} href={href} {...(key === current ? { "aria-current": "page" as const } : {})}>
              {label}
              <ChevronIcon />
            </a>
          ))}
          <a href={WEBAPP_URL}>
            {t.openWeb}
            <ChevronIcon />
          </a>
        </div>
      </details>
    </header>
  );
}
