import type { CSSProperties, ReactNode } from "react";

/*
 * The pictures of the empty screens, drawn from the sticker pieces of design/canvas/emptyart.py (and the phone's Design/EmptyArt.swift): an empty slot
 * (dashed), discs, tiles, words, sparkles. Pieces are placed from the top left of a 300-wide box, whatever the page's direction. Never images.
 */

const resting = "shadow-[0_3px_10px_rgba(20,17,43,0.18)]";
const lifted = "shadow-[0_12px_20px_rgba(20,17,43,0.26)]";
const dash = "#C9C5D3";

/** SVG paths (24-unit boxes) of the icons the pictures use. */
export const icons = {
  search: "M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 0 1 13 0zM16 16l4.5 4.5",
  cloudOff: "M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18zM3 3l18 18",
  book: "M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4.5V11h-6.5",
  sparkle: "M12 3v5M12 16v5M3 12h5M16 12h5",
} as const;

/** A line icon: an SVG path drawn with a round stroke of `width` units (of 24). */
export function Glyph({ path, size = 26, color = "#FFFFFF", width = 2.4 }: { path: string; size?: number; color?: string; width?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

/** The 300-wide box the pieces are placed in. */
export function Art({ height = 200, children }: { height?: number; children: ReactNode }) {
  return (
    <div aria-hidden dir="ltr" className="relative shrink-0" style={{ width: 300, height }}>
      {children}
    </div>
  );
}

/** Puts a piece at (x, y) from the box's top left, turned `rotate` degrees. */
function At({ x, y, rotate = 0, children }: { x: number; y: number; rotate?: number; children: ReactNode }) {
  const style: CSSProperties = { left: x, top: y, transform: rotate ? `rotate(${rotate}deg)` : undefined };
  return (
    <span className="absolute flex" style={style}>
      {children}
    </span>
  );
}

/** An empty place on the sticker sheet: where a sticker will go. */
function Slot({ w, h, r = 14, text }: { w: number; h: number; r?: number; text?: string }) {
  return (
    <span
      className="box-border flex items-center justify-center border-[3px] border-dashed pt-[3px] font-title"
      style={{ width: w, height: h, borderRadius: r, borderColor: dash, color: dash, fontSize: Math.max(14, h / 2) }}
    >
      {text}
    </span>
  );
}

function Disc({ size, fill, border = 4, up, children }: { size: number; fill: string; border?: number; up?: boolean; children?: ReactNode }) {
  return (
    <span className={`box-border flex items-center justify-center rounded-full border-white ${up ? lifted : resting}`} style={{ width: size, height: size, background: fill, borderWidth: border }}>
      {children}
    </span>
  );
}

function Tile({ w, h, fill, r = 16, border = 4, up, children }: { w: number; h: number; fill: string; r?: number; border?: number; up?: boolean; children?: ReactNode }) {
  return (
    <span className={`box-border flex items-center justify-center border-white ${up ? lifted : resting}`} style={{ width: w, height: h, borderRadius: r, background: fill, borderWidth: border }}>
      {children}
    </span>
  );
}

function Word({ text, fill = "#2F35F5", color = "#FFFFFF", size = 20, up }: { text: string; fill?: string; color?: string; size?: number; up?: boolean }) {
  return (
    <span className={`whitespace-nowrap rounded-xl border-4 border-white px-3 pb-[3px] font-poem ${up ? lifted : resting}`} style={{ background: fill, color, fontSize: size }}>
      {text}
    </span>
  );
}

function Sparkle({ x, y, color = "#FFB703", size = 18 }: { x: number; y: number; color?: string; size?: number }) {
  return (
    <At x={x} y={y}>
      <Glyph path={icons.sparkle} size={size} color={color} width={3} />
    </At>
  );
}

/** Nothing found: three slots, a magnifier over the last. */
export const SearchArt = () => (
  <Art>
    <At x={30} y={70}><Slot w={70} h={46} r={12} /></At>
    <At x={110} y={70}><Slot w={70} h={46} r={12} text="؟" /></At>
    <At x={190} y={70}><Slot w={70} h={46} r={12} /></At>
    <At x={170} y={6} rotate={-10}><Disc size={96} fill="#2F35F5" border={6} up><Glyph path={icons.search} size={46} width={3} /></Disc></At>
    <Sparkle x={36} y={30} color="#FF3D8B" />
    <Sparkle x={150} y={150} size={16} />
  </Art>
);

/** The search before anything is typed: the magnifier between two words that can be searched. */
export const SearchStartArt = () => (
  <Art height={110}>
    <At x={110} y={8} rotate={-8}><Disc size={80} fill="#2F35F5" border={5} up><Glyph path={icons.search} size={38} width={3} /></Disc></At>
    <At x={40} y={50} rotate={-6}><Word text="سعدی" fill="#FFFFFF" color="#14112B" size={17} /></At>
    <At x={198} y={54} rotate={7}><Word text="گلستان" fill="#FF4D24" size={17} /></At>
    <Sparkle x={250} y={14} size={16} />
  </Art>
);

/** A book that isn't in the library: a «؟» sticker between two empty places. */
export const LibraryArt = () => (
  <Art height={180}>
    <At x={30} y={60}><Slot w={64} h={90} r={10} /></At>
    <At x={206} y={60}><Slot w={64} h={90} r={10} /></At>
    <At x={112} y={30} rotate={6}>
      <Tile w={76} h={108} fill="#FF3D8B" r={12} border={5} up><span className="pt-[11px] font-title text-[40px] leading-none text-white">؟</span></Tile>
    </At>
    <Sparkle x={60} y={30} />
    <Sparkle x={240} y={170} color="#2F35F5" size={16} />
  </Art>
);

/** A page that isn't there: a «؟» card and a «گم شد» word over a dashed place. */
export const NotFoundArt = () => (
  <Art height={180}>
    <At x={60} y={40}><Slot w={180} h={110} r={22} /></At>
    <At x={96} y={20} rotate={-10}>
      <Tile w={110} h={76} fill="#FFFFFF" r={18} border={5} up><span className="pt-[7px] font-title text-[34px] leading-none text-[#8A8698]">؟</span></Tile>
    </At>
    <At x={176} y={92} rotate={8}><Word text="گم شد" fill="#FF4D24" size={18} up /></At>
    <Sparkle x={250} y={30} />
  </Art>
);

/** A poem that didn't come: the red book with a «دوباره» disc. */
export const PoemFailedArt = () => (
  <Art>
    <At x={104} y={22} rotate={6}><Tile w={96} h={120} fill="#FF4D24" r={18} border={5} up><Glyph path={icons.book} size={46} /></Tile></At>
    <At x={196} y={104} rotate={-8}><Disc size={52} fill="#FFFFFF"><Glyph path={icons.refresh} size={24} color="#14112B" width={2.6} /></Disc></At>
    <At x={40} y={150}><Slot w={80} h={34} r={10} /></At>
    <Sparkle x={70} y={50} />
  </Art>
);

/** No internet: a crossed-out cloud over two empty places. */
export const OfflineArt = () => (
  <Art>
    <At x={96} y={26} rotate={-4}><Tile w={116} h={92} fill="#FFFFFF" r={26} border={5} up><Glyph path={icons.cloudOff} size={52} color="#8A8698" /></Tile></At>
    <At x={40} y={132}><Slot w={90} h={40} r={12} /></At>
    <At x={170} y={132}><Slot w={90} h={40} r={12} /></At>
    <Sparkle x={232} y={30} color="#2F35F5" size={16} />
  </Art>
);
