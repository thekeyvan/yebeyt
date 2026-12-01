import { GlobeIcon } from "./icons";

type Tone = "lapis" | "white" | "glass";

/** A button into the web app (`href` is a full app.yebeyt.com address). */
export function WebButton({ href, children = "روی وب بازی کن", tone = "lapis", small = false }: { href: string; children?: string; tone?: Tone; small?: boolean }) {
  return (
    <a className={`s-btn s-web s-web-${tone}${small ? " s-btn-small" : ""}`} href={href} data-umami-event="web-play">
      <GlobeIcon />
      {children}
    </a>
  );
}
