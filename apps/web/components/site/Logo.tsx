import { docPath, type Lang } from "../../lib/site";

/** The two stickers and the name; goes to the home page of the language. */
export function Logo({ lang = "fa", light = false }: { lang?: Lang; light?: boolean }) {
  return (
    <a className={light ? "s-logo s-logo-light" : "s-logo"} href={docPath(lang, "")}>
      <span className="s-logo-stickers" aria-hidden="true">
        <i />
        <i />
      </span>
      <span className="s-logo-name">{lang === "fa" ? "یه بیت" : "yebeyt"}</span>
    </a>
  );
}
