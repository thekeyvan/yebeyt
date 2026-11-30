import { BRAND, docPath, type Lang } from "../lib/site";

/** The two small stickers beside the name. */
export function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <i />
      <i />
    </span>
  );
}

export function Brand({ lang = "fa" }: { lang?: Lang }) {
  return (
    <a className="brand" href={docPath(lang, "")}>
      <Mark />
      <span>{BRAND[lang]}</span>
    </a>
  );
}
