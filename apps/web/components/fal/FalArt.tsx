import { Nabat } from "../site/Nabat";

const Sparkle = ({ className, color }: { className: string; color: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" aria-hidden="true">
    <path d="M12 3v5M12 16v5M3 12h5M16 12h5" />
  </svg>
);

/** The closed divan with the candy stick and three sparkles (the board's hero art). */
export function FalArt() {
  return (
    <div className="s-fal-art" aria-hidden="true">
      <span className="s-book">
        <b>دیوان</b>
        <i />
      </span>
      <span className="s-fal-nabat">
        <Nabat width={64} height={96} />
      </span>
      <Sparkle className="s-sp1" color="var(--color-amber)" />
      <Sparkle className="s-sp2" color="#fff" />
      <Sparkle className="s-sp3" color="var(--color-magenta)" />
    </div>
  );
}
