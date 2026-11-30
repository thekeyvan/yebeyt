import type { ReactNode } from "react";
import type { GameKey } from "../../lib/home/games";

type Look = { bg: string | [string, string]; fg: string; ac: string };

/** The colours of each game's sticker (design/canvas/gameicons.py). Games with a friend are split on the diagonal. */
const LOOK: Record<GameKey, Look> = {
  daily: { bg: "#2F35F5", fg: "#FFFFFF", ac: "#FFB703" },
  jigsaw: { bg: "#FF4D24", fg: "#FFFFFF", ac: "#FFB703" },
  poet: { bg: "#FFB703", fg: "#14112B", ac: "#2F35F5" },
  misra: { bg: "#6CCB3A", fg: "#14112B", ac: "#FFFFFF" },
  book: { bg: "#FF3D8B", fg: "#FFFFFF", ac: "#FFB703" },
  match: { bg: "#1C20B8", fg: "#FFFFFF", ac: "#6CCB3A" },
  listen: { bg: "#14112B", fg: "#FFFFFF", ac: "#FF3D8B" },
  mosh: { bg: ["#FFB703", "#2F35F5"], fg: "#14112B", ac: "#FFFFFF" },
  duel: { bg: ["#FF4D24", "#FF3D8B"], fg: "#FFFFFF", ac: "#FFB703" },
};

const round = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

function glyph(key: GameKey, { bg, fg, ac }: Look): ReactNode {
  const edge = typeof bg === "string" ? bg : bg[0];
  const s = { ...round, stroke: fg, strokeWidth: 2.1 };
  const a = { ...round, stroke: ac, strokeWidth: 2.3 };
  switch (key) {
    case "daily":
      return (
        <>
          <rect x="4" y="5.5" width="16" height="14.5" rx="3" {...s} />
          <path d="M8.5 3.5v4M15.5 3.5v4" {...s} />
          <rect x="7" y="11.2" width="4.4" height="5.6" rx="1.2" fill={ac} />
          <rect x="12.6" y="11.2" width="4.4" height="5.6" rx="1.2" fill="none" stroke={fg} strokeWidth="1.5" strokeDasharray="1.6 1.3" />
        </>
      );
    case "jigsaw":
      return (
        <>
          <g transform="rotate(-10 7.5 12)">
            <rect x="3.2" y="6.2" width="8.6" height="11.6" rx="2.3" fill={fg} />
            <path d="M5.6 12h3.8" stroke={edge} strokeWidth="1.8" strokeLinecap="round" />
          </g>
          <g transform="rotate(9 16.5 12.5)">
            <rect x="12.2" y="6.7" width="8.6" height="11.6" rx="2.3" fill={ac} />
            <path d="M14.6 12.5h3.8" stroke={edge} strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </>
      );
    case "poet":
      return (
        <>
          <circle cx="10.5" cy="10" r="4.1" {...s} />
          <path d="M3.2 21c1.2-4 4-6 7.3-6s6.1 2 7.3 6" {...s} />
          <circle cx="18.6" cy="5.6" r="4" fill={ac} />
          <path d="M17.3 4.7a1.4 1.4 0 1 1 2 1.3c-.5.2-.7.5-.7 1" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="18.6" cy="8.1" r=".7" fill="#FFFFFF" />
        </>
      );
    case "misra":
      return (
        <>
          <path d="M20 7.5H6" {...s} strokeWidth="2.6" />
          <path d="M20 13H11" {...s} strokeDasharray="2.4 2.6" />
          <path d="M9 18.5H3.8M6.3 16l-2.5 2.5L6.3 21" {...a} />
        </>
      );
    case "book":
      return (
        <>
          <path d="M3.5 6.8c2.8-1.4 5.6-1.1 8.5.8v12c-2.9-1.9-5.7-2.2-8.5-.8z" fill={fg} />
          <path d="M20.5 6.8c-2.8-1.4-5.6-1.1-8.5.8v12c2.9-1.9 5.7-2.2 8.5-.8z" fill={fg} opacity="0.78" />
          <circle cx="12" cy="4.6" r="3.4" fill={ac} stroke={edge} strokeWidth="1.4" />
          <path d="M11 3.9a1.1 1.1 0 1 1 1.5 1c-.4.2-.5.4-.5.8" fill="none" stroke="#14112B" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="12" cy="6.6" r=".55" fill="#14112B" />
        </>
      );
    case "match":
      return (
        <>
          <rect x="13.5" y="4" width="7.5" height="5.2" rx="2" fill={fg} />
          <rect x="3" y="14.8" width="7.5" height="5.2" rx="2" fill={fg} />
          <rect x="3" y="4" width="7.5" height="5.2" rx="2" fill="none" stroke={fg} strokeWidth="1.6" opacity="0.6" />
          <rect x="13.5" y="14.8" width="7.5" height="5.2" rx="2" fill="none" stroke={fg} strokeWidth="1.6" opacity="0.6" />
          <path d="M13.5 6.6c-4 0-0.5 10.8-3 10.8" {...a} />
        </>
      );
    case "listen":
      return (
        <>
          <path d="M4.2 15v-3a7.8 7.8 0 0 1 15.6 0v3" {...s} />
          <rect x="3" y="14" width="4.6" height="6.6" rx="1.9" fill={fg} />
          <rect x="16.4" y="14" width="4.6" height="6.6" rx="1.9" fill={fg} />
          <path d="M8.6 17.2c.9-2.2 1.8 2.2 2.7 0s1.8 2.2 2.7 0 1.8 2.2 2.7 0" {...a} strokeWidth="1.9" />
        </>
      );
    case "mosh":
      return (
        <>
          <path d="M4 4.5h9.5a2 2 0 0 1 2 2v4.3a2 2 0 0 1-2 2H8.3l-3.1 2.7v-2.7H4a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z" fill={fg} />
          <path d="M11 11.6h9a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-.6v2.7l-3.1-2.7H11a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z" fill={ac} stroke="#14112B" strokeWidth="1.2" />
          <path d="M13.2 15.6h5" stroke="#2F35F5" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M6 8.6h5" stroke={edge} strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case "duel":
      return (
        <>
          <circle cx="5.8" cy="9.4" r="2.8" fill={fg} />
          <path d="M1.8 19.5c.6-3 2.1-4.6 4-4.6s3.4 1.6 4 4.6z" fill={fg} />
          <circle cx="18.2" cy="9.4" r="2.8" fill={fg} />
          <path d="M14.2 19.5c.6-3 2.1-4.6 4-4.6s3.4 1.6 4 4.6z" fill={fg} />
          <path d="M13.2 2.8L9.4 11.2h3.1l-1.2 7 4.4-9.4h-3.2z" fill={ac} stroke="#14112B" strokeWidth="1.1" strokeLinejoin="round" />
        </>
      );
  }
}

/** A game's sticker: a coloured circle with a white border and its glyph. Decorative; the name is beside it. */
export function GameIcon({ game, className = "" }: { game: GameKey; className?: string }) {
  const look = LOOK[game];
  const background = typeof look.bg === "string" ? look.bg : `linear-gradient(135deg, ${look.bg[0]} 50%, ${look.bg[1]} 50%)`;
  return (
    <span className={className ? `s-gameicon ${className}` : "s-gameicon"} aria-hidden="true" style={{ background }}>
      <svg width="56%" height="56%" viewBox="0 0 24 24">
        {glyph(game, look)}
      </svg>
    </span>
  );
}
