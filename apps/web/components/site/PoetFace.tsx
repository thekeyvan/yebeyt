import { POET_PICTURES } from "../../lib/home/poets";
import type { LibraryPoet } from "../../lib/home/types";

/** A poet's picture, or a circle in the poet's colour with the first letter of the name. Decorative: the name is written beside it. */
export function PoetFace({ poet, className = "" }: { poet: LibraryPoet; className?: string }) {
  const style = { background: `var(--color-${poet.color})` };
  return (
    <span className={className ? `s-face ${className}` : "s-face"} style={style} aria-hidden="true">
      {POET_PICTURES.has(poet.slug) ? (
        <img src={`/poets/${poet.slug}.webp`} alt="" width={220} height={220} loading="lazy" decoding="async" />
      ) : (
        poet.name.charAt(0)
      )}
    </span>
  );
}
