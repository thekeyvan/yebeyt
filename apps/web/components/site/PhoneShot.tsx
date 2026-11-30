/**
 * The picture of an app screen in a phone. Files: 540×1169 (a 390×844 screen at about 1.4×) and a 320-wide one, chosen by `srcset`;
 * CSS sets the shown size (`--w`) per place and `sizes` says it. `hero` is the page's main picture (eager, fetched first);
 * `eager` is for the others that are on the first screen; the rest load lazily.
 */
export function PhoneShot({ name, className = "", sizes, hero = false, eager = false }: { name: string; className?: string; sizes: string; hero?: boolean; eager?: boolean }) {
  return (
    <div className={className ? `s-phone ${className}` : "s-phone"} aria-hidden="true">
      <img
        src={`/shots/${name}.webp`}
        srcSet={`/shots/${name}-320.webp 320w, /shots/${name}.webp 540w`}
        sizes={sizes}
        alt=""
        width={540}
        height={1169}
        loading={hero || eager ? "eager" : "lazy"}
        decoding="async"
        {...(hero ? { fetchPriority: "high" as const } : {})}
      />
    </div>
  );
}
