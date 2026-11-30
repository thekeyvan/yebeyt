"use client";

import type { CSSProperties } from "react";
import { PoetCircle } from "../library/PoetCircle";
import { useLibraryData } from "../../lib/library/browser";
import { Art, At, Slot, Sparkle, Tile, Word } from "../empty/art";

/** The night of the fal's first screens: deep lapis with light dots (`FalIntro`, `FalOpening`). */
export const night = "#1C20B8";
export const nightStyle: CSSProperties = { backgroundColor: night, backgroundImage: "radial-gradient(rgba(255,255,255,0.16) 1.2px, transparent 1.2px)", backgroundSize: "18px 18px" };
export const amberTint = "#FFF4D6";

const candy = ["#FFD36B", "#F7B731", "#FFE49A", "#E89B0B", "#FFC94A"];

/** A fixed little generator, so the stick of candy looks the same every time. */
function generator(seed: number): (low: number, high: number) => number {
  let state = seed;
  return (low, high) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return low + Math.floor((state / 2 ** 32) * (high - low + 1));
  };
}

/** شاخ نبات: a stick of saffron rock candy on a white sticker, the fal's own picture (`nabat()` of emptyart.py). */
export function Nabat({ height = 120 }: { height?: number }) {
  const next = generator(7);
  const bits: { size: number; x: number; y: number; turn: number; color: string }[] = [];
  for (let y = 16; y < height - 30; y += 11) {
    for (let count = 0; count < 3; count++) {
      const size = next(11, 19);
      bits.push({ size, x: next(9, 37 - Math.floor(size / 2)), y: y + next(-4, 4), turn: next(20, 70), color: candy[next(0, candy.length - 1)]! });
    }
  }
  return (
    <span aria-hidden dir="ltr" className="relative box-border block shrink-0 rounded-[26px] bg-white shadow-[0_3px_10px_rgba(20,17,43,0.18)]" style={{ width: 56, height }}>
      <span className="absolute rounded-[3px]" style={{ left: 25, top: 5, width: 5, height: height - 10, background: "#B9803A" }} />
      {bits.map((bit, index) => (
        <span key={index} className="absolute rounded-[3px] ring-1 ring-inset ring-white/45" style={{ left: bit.x, top: bit.y, width: bit.size, height: bit.size, background: bit.color, transform: `rotate(${bit.turn}deg)` }} />
      ))}
    </span>
  );
}

/** The closed divan: a lapis book with a white label and its magenta ribbon (`ghazal_book()` of emptyart.py). */
export function ClosedDivan({ width = 96, height = 120 }: { width?: number; height?: number }) {
  return (
    <span
      aria-hidden
      dir="ltr"
      className="relative box-border flex items-center justify-center rounded-l-[10px] rounded-r-[18px] border-[5px] border-white bg-lapis shadow-[0_3px_10px_rgba(20,17,43,0.18)]"
      style={{ width, height }}
    >
      <span className="flex flex-col items-center rounded-[10px] bg-white text-lapis shadow-[0_2px_4px_rgba(20,17,43,0.18)]" style={{ gap: Math.max(3, Math.floor(height / 30)), padding: `${Math.floor(height / 24)}px ${Math.floor(width / 9)}px ${Math.floor(height / 30)}px` }}>
        <span className="font-title leading-none" style={{ fontSize: Math.max(12, Math.floor(width / 6)), paddingTop: 3 }}>دیوان</span>
        <span className="flex gap-[3px]">
          <span className="h-[3px] rounded-sm bg-lapis" style={{ width: Math.floor(width / 8) }} />
          <span className="h-[3px] rounded-sm bg-lapis opacity-50" style={{ width: Math.floor(width / 8) }} />
        </span>
      </span>
      <span className="absolute bg-magenta" style={{ bottom: -18, left: Math.floor(width / 3), width: 12, height: 26, clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 75%, 0 100%)" }} />
    </span>
  );
}

/** The scene of `FalIntro`: the closed divan, the شاخ نبات, Hafez's picture and three sparkles. */
export function FalIntroArt() {
  const { value } = useLibraryData();
  const hafez = value?.library.poet("hafez");
  return (
    <Art height={230}>
      <At x={84} y={34} rotate={-5}><ClosedDivan width={132} height={168} /></At>
      <At x={196} y={22} rotate={16}><Nabat height={150} /></At>
      {hafez && <At x={54} y={150} rotate={-8}><PoetCircle poet={hafez} size={70} border={5} /></At>}
      <Sparkle x={40} y={40} size={20} />
      <Sparkle x={262} y={176} color="#FFFFFF" size={16} />
      <Sparkle x={30} y={120} color="#FF3D8B" size={14} />
    </Art>
  );
}

/** The scene of `FalOpening`: five pages that fan out wider as the ring fills (`spread` is 0 to 1; under Reduce Motion it stays 0), with two words of the couplet. */
export function FalOpeningArt({ spread }: { spread: number }) {
  return (
    <Art height={230}>
      {[0, 1, 2, 3, 4].map((index) => (
        <At key={index} x={80 + index * 14} y={40 + Math.abs(index - 2) * 6} rotate={(index - 2) * (12 + 14 * spread)}>
          <span style={{ zIndex: index }}>
            <Tile w={90} h={120} fill="#FFFFFF" r={10} border={4}>
              <span className="flex w-14 flex-col gap-[7px]">
                {[0, 1, 2, 3, 4].map((line) => (
                  <span key={line} className="h-1 rounded-sm bg-ring" />
                ))}
              </span>
            </Tile>
          </span>
        </At>
      ))}
      <At x={40} y={150} rotate={-10}><Word text="غم مخور" fill="#FFB703" color="#14112B" size={20} up /></At>
      <At x={214} y={14} rotate={12}><Word text="یوسف" fill="#FFFFFF" color="#14112B" size={18} up /></At>
      <Sparkle x={30} y={40} size={22} />
      <Sparkle x={260} y={120} color="#FFFFFF" size={18} />
      <Sparkle x={150} y={186} color="#FF3D8B" size={16} />
    </Art>
  );
}

/** No fal yet: a شاخ نبات between two empty places (`art_nabat_small()` of emptyart.py). */
export const FalHistoryArt = () => (
  <Art height={200}>
    <At x={40} y={70}><Slot w={70} h={46} r={12} /></At>
    <At x={200} y={100}><Slot w={60} h={46} r={12} /></At>
    <At x={128} y={20} rotate={14}><Nabat height={150} /></At>
    <Sparkle x={60} y={30} />
    <Sparkle x={230} y={50} color="#FF3D8B" />
  </Art>
);
