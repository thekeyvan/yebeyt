import type { CSSProperties, ReactNode } from "react";
import { persianDigits } from "../../lib/persian";
import type { AvatarParts } from "@yebeyt/avatar";
import { GameIcon } from "../games/GameIcon";
import { ChatFace } from "../messages/ChatFace";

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
  check: "M5 12.5l4.5 4.5L19 7.5",
  clock: "M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0zM12 7.5V12l3 2",
  mute: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5",
  medal: "M6.5 15a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0zM8.5 10.5L6 3h4l2 5 2-5h4l-2.5 7.5",
  users: "M5.5 8.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 7.8M18.5 14.4A6.5 6.5 0 0 1 21.5 20",
  wave: "M7 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5V4a1.5 1.5 0 0 1 3 0v6m0-4.5a1.5 1.5 0 0 1 3 0V12m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-5-2.7L4 14.5a1.6 1.6 0 0 1 2.6-1.8L7 13",
  plane: "M21 3L10 14M21 3l-7 18-4-7-7-4z",
  envelope: "M5.5 5.5h13a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16V8a2.5 2.5 0 0 1 2.5-2.5zM3.5 7l8.5 6 8.5-6",
  bookmark: "M6 3.5h12v17l-6-4-6 4z",
  lock: "M7 11h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM8 11V8a4 4 0 0 1 8 0v3",
  plus: "M12 5v14M5 12h14",
  globe: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
} as const;

/** A line icon: an SVG path drawn with a round stroke of `width` units (of 24). */
export function Glyph({ path, size = 26, color = "#FFFFFF", width = 2.4, filled }: { path: string; size?: number; color?: string; width?: number; /** Filled as well as drawn (the bookmark). */ filled?: boolean }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : "none"} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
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
export function At({ x, y, rotate = 0, children }: { x: number; y: number; rotate?: number; children: ReactNode }) {
  const style: CSSProperties = { left: x, top: y, transform: rotate ? `rotate(${rotate}deg)` : undefined };
  return (
    <span className="absolute flex" style={style}>
      {children}
    </span>
  );
}

/** An empty place on the sticker sheet: where a sticker will go. */
export function Slot({ w, h, r = 14, text }: { w: number; h: number; r?: number; text?: string }) {
  return (
    <span
      className="box-border flex items-center justify-center border-[3px] border-dashed pt-[3px] font-title"
      style={{ width: w, height: h, borderRadius: r, borderColor: dash, color: dash, fontSize: Math.max(14, h / 2) }}
    >
      {text}
    </span>
  );
}

export function Disc({ size, fill, border = 4, up, children }: { size: number; fill: string; border?: number; up?: boolean; children?: ReactNode }) {
  return (
    <span className={`box-border flex items-center justify-center rounded-full border-white ${up ? lifted : resting}`} style={{ width: size, height: size, background: fill, borderWidth: border }}>
      {children}
    </span>
  );
}

export function Tile({ w, h, fill, r = 16, border = 4, up, children }: { w: number; h: number; fill: string; r?: number; border?: number; up?: boolean; children?: ReactNode }) {
  return (
    <span className={`box-border flex items-center justify-center border-white ${up ? lifted : resting}`} style={{ width: w, height: h, borderRadius: r, background: fill, borderWidth: border }}>
      {children}
    </span>
  );
}

export function Word({ text, fill = "#2F35F5", color = "#FFFFFF", size = 20, up }: { text: string; fill?: string; color?: string; size?: number; up?: boolean }) {
  return (
    <span className={`whitespace-nowrap rounded-xl border-4 border-white px-3 pb-[3px] font-poem ${up ? lifted : resting}`} style={{ background: fill, color, fontSize: size }}>
      {text}
    </span>
  );
}

/** A small pill sticker («تا فردا», «۱۰۰ امتیاز»). */
export function Pill({ text, fill = "#FFB703", color = "#14112B", size = 13 }: { text: string; fill?: string; color?: string; size?: number }) {
  return (
    <span dir="auto" className={`whitespace-nowrap rounded-full border-[3px] border-white px-[11px] py-[3px] font-bold ${resting}`} style={{ background: fill, color, fontSize: size }}>
      {text}
    </span>
  );
}

export function Sparkle({ x, y, color = "#FFB703", size = 18 }: { x: number; y: number; color?: string; size?: number }) {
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

/** Today's puzzle is solved: the green check with the points and «تا فردا». */
export const DoneArt = ({ points }: { points: number }) => (
  <Art>
    <At x={100} y={30} rotate={-6}><Disc size={110} fill="#6CCB3A" border={7} up><Glyph path={icons.check} size={56} width={3.4} /></Disc></At>
    <At x={196} y={120} rotate={6}><Pill text="تا فردا" fill="#14112B" color="#FFFFFF" size={14} /></At>
    <At x={30} y={120} rotate={-8}><Pill text={`${persianDigits(points)} امتیاز`} size={14} /></At>
    <Sparkle x={60} y={40} color="#FF3D8B" />
    <Sparkle x={232} y={40} color="#2F35F5" />
    <Sparkle x={150} y={160} size={14} />
  </Art>
);

/** Today's puzzle didn't come: four empty places and the clock. */
export const DailyMissingArt = () => (
  <Art height={180}>
    {[0, 1, 2, 3].map((n) => (
      <At key={n} x={30 + 62 * n} y={70}><Slot w={52} h={52} r={12} /></At>
    ))}
    <At x={200} y={14} rotate={10}><Disc size={70} fill="#2F35F5" border={5} up><Glyph path={icons.clock} size={34} width={2.6} /></Disc></At>
    <At x={56} y={140} rotate={-10}><Word text="د" fill="#FFB703" color="#14112B" /></At>
    <Sparkle x={40} y={30} color="#FF3D8B" />
  </Art>
);

/** A game that needs the internet: the muted disc beside an empty place. */
export const MuteArt = () => (
  <Art>
    <At x={104} y={30} rotate={-6}><Disc size={100} fill="#14112B" border={6} up><Glyph path={icons.mute} size={46} /></Disc></At>
    <At x={36} y={140} rotate={-6}><Word text="بخون برام" fill="#FFFFFF" color="#14112B" size={18} /></At>
    <At x={196} y={136}><Slot w={70} h={38} r={12} /></At>
    <Sparkle x={232} y={40} color="#FF3D8B" />
  </Art>
);

/** The three places of the podium, empty; `week` puts the new week's sticker over them, else the medal. */
export const BoardArt = ({ week }: { week?: boolean }) => (
  <Art>
    <At x={40} y={104}><Slot w={64} h={76} r={12} text="۲" /></At>
    <At x={118} y={74}><Slot w={64} h={106} r={12} text="۱" /></At>
    <At x={196} y={124}><Slot w={64} h={56} r={12} text="۳" /></At>
    {week ? (
      <>
        <At x={110} y={16} rotate={-6}><Pill text="شنبه · هفته‌ی تازه" fill="#FF4D24" color="#FFFFFF" /></At>
        <Sparkle x={50} y={40} />
        <Sparkle x={250} y={80} color="#2F35F5" size={16} />
      </>
    ) : (
      <>
        <At x={126} y={6} rotate={10}><Disc size={62} fill="#FFB703" border={5} up><Glyph path={icons.medal} size={30} color="#14112B" /></Disc></At>
        <Sparkle x={60} y={50} color="#2F35F5" />
        <Sparkle x={236} y={70} color="#FF4D24" size={16} />
      </>
    )}
  </Art>
);

/** My place in a picture: an amber disc with the first letter of my name, or the friends' icon. */
function Me({ size, initial }: { size: number; initial?: string }) {
  return (
    <Disc size={size} fill="#FFB703" border={5} up>
      {initial ? <span className="pt-1 font-title leading-none text-ink" style={{ fontSize: size / 2 - 4 }}>{initial}</span> : <Glyph path={icons.users} size={size * 0.45} color="#14112B" />}
    </Disc>
  );
}

/** The first letter of a name, for `FriendsArt` and `LobbyLinkArt`. */
export const initialOf = (name: string | null | undefined): string | undefined => (name ? [...name][0] : undefined);

/** Nobody here yet: me between two places for friends. */
export const FriendsArt = ({ initial }: { initial?: string }) => (
  <Art>
    <At x={26} y={70}><Slot w={66} h={66} r={33} text="+" /></At>
    <At x={208} y={70}><Slot w={66} h={66} r={33} text="+" /></At>
    <At x={108} y={50}><Me size={84} initial={initial} /></At>
    <At x={70} y={146} rotate={-3}><Pill text="دوستات اینجا میان" fill="#FFFFFF" color="#14112B" size={12} /></At>
    <Sparkle x={200} y={26} color="#FF3D8B" />
  </Art>
);

/** The lobby's card: me, the link of the game and two places for friends. */
export const LobbyLinkArt = ({ initial }: { initial?: string }) => (
  <Art height={126}>
    <At x={40} y={30}><Slot w={60} h={60} r={30} text="+" /></At>
    <At x={200} y={30}><Slot w={60} h={60} r={30} text="+" /></At>
    <At x={114} y={14}><Me size={72} initial={initial} /></At>
    <At x={112} y={92} rotate={-3}><Pill text="yebeyt.com/g/7KQ2" fill="#FFFFFF" color="#2F35F5" size={12} /></At>
  </Art>
);

/** The games tab's card: the مشاعره sticker between two empty places. */
export const GamesFriendsArt = () => (
  <Art height={100}>
    <At x={46} y={30}><Slot w={58} h={58} r={29} /></At>
    <At x={196} y={30}><Slot w={58} h={58} r={29} /></At>
    <At x={116} y={14} rotate={-6}><GameIcon kind="mosh" size={70} /></At>
    <Sparkle x={250} y={20} />
  </Art>
);

/** A challenge or game that is over or wrong: its code on a card, «تموم شد» over it. A game has no code to show: «؟». */
export const ChallengeGoneArt = ({ code }: { code?: string }) => (
  <Art height={190}>
    <At x={60} y={50} rotate={-6}>
      <Tile w={180} h={96} fill="#FFFFFF" r={20} border={5} up>
        <span className="flex flex-col items-center gap-1">
          <span className="text-xs text-[#8A8698]">{code ? "کد چالش" : "بازی"}</span>
          <span dir="ltr" className="pt-[3px] font-title text-[30px] leading-none tracking-[2px] text-ink">{code ?? "؟"}</span>
        </span>
      </Tile>
    </At>
    <At x={180} y={26} rotate={10}><Pill text="تموم شد" fill="#FF4D24" color="#FFFFFF" /></At>
    <At x={40} y={150}><Slot w={80} h={30} r={10} /></At>
    <Sparkle x={250} y={140} />
  </Art>
);

const bookmarkTile = (w: number, h: number, r: number, border: number, glyph: number) => (
  <Tile w={w} h={h} fill="#FF3D8B" r={r} border={border} up><Glyph path={icons.bookmark} size={glyph} width={0} filled /></Tile>
);

/** Nobody has asked: the waving hand over two empty places. */
export const RequestsArt = () => (
  <Art>
    <At x={110} y={30} rotate={8}><Disc size={96} fill="#FFB703" border={6} up><Glyph path={icons.wave} size={46} color="#14112B" width={2.2} /></Disc></At>
    <At x={30} y={136}><Slot w={110} h={44} r={14} /></At>
    <At x={160} y={136}><Slot w={110} h={44} r={14} /></At>
    <Sparkle x={54} y={40} color="#FF3D8B" />
  </Art>
);

/** No chat yet: the plane that flies off along a dotted line, and an envelope waiting. */
export const InboxArt = () => (
  <Art>
    <At x={30} y={70}>
      <svg aria-hidden width={220} height={120} viewBox="0 0 220 120" fill="none" stroke={dash} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round"><path d="M10 110 C 60 40, 120 120, 200 20" /></svg>
    </At>
    <At x={180} y={10} rotate={-12}><Disc size={86} fill="#FF3D8B" border={6} up><Glyph path={icons.plane} size={40} width={2.6} /></Disc></At>
    <At x={24} y={120} rotate={6}><Tile w={78} h={58} fill="#FFFFFF" r={14}><Glyph path={icons.envelope} size={34} color="#8A8698" width={2.2} /></Tile></At>
    <Sparkle x={130} y={40} />
  </Art>
);

/** The messages for a guest: me and a friend with a line of poetry between us, and the plane. */
export const GuestInboxArt = ({ initial, friend }: { initial?: string; friend?: AvatarParts | null }) => (
  <Art height={190}>
    <At x={36} y={50} rotate={-6}><Me size={76} initial={initial} /></At>
    <At x={188} y={50} rotate={6}><ChatFace parts={friend ?? null} size={76} padding={4} /></At>
    <At x={96} y={18} rotate={-4}><Word text="الا یا ایها الساقی" fill="#FFFFFF" color="#14112B" size={15} up /></At>
    <At x={112} y={116}><Disc size={56} fill="#2F35F5" up><Glyph path={icons.plane} size={24} /></Disc></At>
    <Sparkle x={150} y={170} size={16} />
  </Art>
);

/** The divan with nothing kept: two empty lines, the magenta bookmark and two words waiting. */
export const DivanArt = () => (
  <Art>
    <At x={54} y={44}><Slot w={190} h={46} r={14} /></At>
    <At x={54} y={104}><Slot w={150} h={46} r={14} /></At>
    <At x={196} y={16} rotate={10}>{bookmarkTile(64, 84, 16, 5, 32)}</At>
    <At x={24} y={150} rotate={-8}><Word text="دل" fill="#FF4D24" size={19} /></At>
    <At x={92} y={160} rotate={5}><Word text="بیت" fill="#FFFFFF" color="#14112B" size={18} /></At>
    <Sparkle x={250} y={140} />
  </Art>
);

/** The same, smaller, for the sheet that picks a couplet. */
export const PickerDivanArt = () => (
  <Art height={116}>
    <At x={60} y={20}><Slot w={180} h={40} r={12} /></At>
    <At x={60} y={70}><Slot w={140} h={40} r={12} /></At>
    <At x={200} y={6} rotate={10}>{bookmarkTile(52, 68, 14, 4, 26)}</At>
  </Art>
);

/** The divan of two: the bookmark over two empty lines, and the two faces under them. */
export const SharedDivanArt = ({ initial, friend }: { initial?: string; friend?: AvatarParts | null }) => (
  <Art>
    <At x={54} y={44}><Slot w={190} h={46} r={14} /></At>
    <At x={54} y={104}><Slot w={150} h={46} r={14} /></At>
    <At x={196} y={18} rotate={10}>{bookmarkTile(64, 84, 16, 5, 32)}</At>
    <At x={20} y={140} rotate={-8}><ChatFace parts={friend ?? null} size={56} padding={4} /></At>
    <At x={64} y={146} rotate={6}><Me size={56} initial={initial} /></At>
    <Sparkle x={250} y={150} />
  </Art>
);

/** A page that is private to me (board `PersonPrivate`): two empty places and the lock. */
export const PrivatePageArt = () => (
  <Art height={190}>
    <At x={40} y={30}><Slot w={170} h={50} r={14} /></At>
    <At x={40} y={96}><Slot w={170} h={50} r={14} /></At>
    <At x={186} y={8} rotate={8}><Disc size={76} fill="#14112B" border={5} up><Glyph path={icons.lock} size={32} width={2.2} /></Disc></At>
    <Sparkle x={34} y={160} />
  </Art>
);

/** The invite link whose name is still to be made: «yebeyt.com/i/» and a dashed place, and the lock. */
export const InviteNoNameArt = () => (
  <Art height={180}>
    <At x={40} y={50} rotate={-4}>
      <Tile w={220} h={70} fill="#FFFFFF" r={18} border={5} up>
        <span dir="ltr" className="flex items-center gap-1 text-base font-bold text-ink">
          yebeyt.com/i/
          <span className="box-border inline-block h-[26px] w-[70px] rounded-lg border-[3px] border-dashed" style={{ borderColor: dash }} />
        </span>
      </Tile>
    </At>
    <At x={222} y={24} rotate={10}><Disc size={52} fill="#FFB703"><Glyph path={icons.lock} size={22} color="#14112B" /></Disc></At>
    <Sparkle x={50} y={150} color="#FF3D8B" />
    <Sparkle x={240} y={150} color="#2F35F5" size={16} />
  </Art>
);

/** Someone just became a friend: their face with «تازه دوست شدید» on it. */
export const NewFriendArt = ({ parts }: { parts: AvatarParts | null }) => (
  <span aria-hidden className="relative flex">
    <ChatFace parts={parts} size={96} padding={5} />
    <span className="absolute -bottom-1.5 -left-[18px] flex -rotate-[10deg]"><Pill text="تازه دوست شدید" size={12} /></span>
  </span>
);
