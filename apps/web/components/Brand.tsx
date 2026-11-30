import { BRAND, docPath } from "../lib/site";

/** The two small stickers beside the name. */
export function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <i />
      <i />
    </span>
  );
}

export function Brand() {
  return (
    <a className="brand" href={docPath("fa", "")}>
      <Mark />
      <span>{BRAND.fa}</span>
    </a>
  );
}
