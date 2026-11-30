"use client";

import { persianDigits } from "../../lib/persian";
import { night } from "./art";

/** The hold ring of `FalIntro` and `FalOpening`: a track, an amber arc that grows with `progress`, and the white button in the middle («نگه دار», or the percent with «نگه دار» under it once it is filling). */
export function FalRing({ progress, size = 132 }: { progress: number; size?: number }) {
  const unit = size / 132;
  const radius = 58 * unit;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg aria-hidden width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={9 * unit} />
        {progress > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#FFB703"
            strokeWidth={9 * unit}
            strokeLinecap="round"
            strokeDasharray={`${circumference * progress} ${circumference}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      <span className="relative flex flex-col items-center justify-center rounded-full bg-white shadow-[0_8px_22px_rgba(0,0,0,0.3)]" style={{ width: 96 * unit, height: 96 * unit, color: night }}>
        <span className="pt-1 font-title text-[21px] leading-none">{progress > 0 ? `${persianDigits(Math.round(progress * 100))}٪` : "نگه دار"}</span>
        {progress > 0 && <span className="text-[11px] text-muted">نگه دار</span>}
      </span>
    </span>
  );
}
