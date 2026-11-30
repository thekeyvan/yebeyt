"use client";

import { useReducedMotion } from "motion/react";
import { falPoem } from "../../lib/fal/debug";
import { hafezGhazals, pickGhazal } from "../../lib/fal/ghazal";
import { libraryData } from "../../lib/library/browser";
import { Glyph, icons } from "../empty/art";
import { FalIntroArt, FalOpeningArt, nightStyle } from "./art";
import { FalBar, FalRoundButton } from "./chrome";
import { FalRing } from "./FalRing";
import { useHold } from "./useHold";

/** The ghazal a full ring draws: one of the 495 of Hafez's main section, which are bundled, so no network is asked. */
async function draw(): Promise<string | undefined> {
  try {
    const { library, indexes } = await libraryData();
    const hafez = library.bookAt("/hafez");
    if (!hafez) return undefined;
    return pickGhazal(hafezGhazals(hafez, await indexes.index(hafez)), falPoem())?.path;
  } catch {
    return undefined; // the library did not load: the ring starts over
  }
}

/**
 * `FalIntro` and `FalOpening` (Fal/FalIntroScreen.swift): night, the closed divan, the old words to Hafez and the ring. Holding the ring for two seconds opens the
 * divan (the scene turns its pages while it fills); letting go early drains it and the intro comes back. «با یه دوست فال بگیر» under the ring goes on to `FalFriend`.
 */
export function FalIntro({ onHistory, onFriend, onOpened }: { onHistory: () => void; onFriend: () => void; onOpened: (path: string) => void }) {
  const reduce = useReducedMotion();
  const { hold, handlers, finish, reset } = useHold(() => {
    void draw().then((path) => (path ? onOpened(path) : reset()));
  });
  const opening = hold.progress > 0 || hold.isActive;
  return (
    <div className="flex h-full flex-col text-white" style={nightStyle} data-testid="fal-intro">
      <FalBar
        title="فال حافظ"
        subtitle={opening ? "داره باز می‌شه" : "نیت کن، بعد نگه دار"}
        dark
        trailing={
          <FalRoundButton label="فال‌های من" dark testId="fal-history" onClick={onHistory}>
            <Glyph path={icons.clock} size={20} width={2.2} />
          </FalRoundButton>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-[22px] pt-4">
        {opening ? (
          <div data-testid="fal-opening" className="flex flex-col items-center gap-4 pt-[30px]">
            <FalOpeningArt spread={reduce ? 0 : hold.progress} />
            <p className="pt-2.5 font-title text-[26px] leading-[1.3]">ول نکن…</p>
            <p className="text-center text-sm leading-[1.8] text-white/80">
              ورق‌ها دارن می‌چرخن. هر چی بیشتر نگه داری،
              <br />
              گوشی آروم‌تر می‌لرزه، تا دیوان باز شه.
            </p>
          </div>
        ) : (
          <>
            <FalIntroArt />
            <p data-testid="fal-wish" className="w-full rounded-[22px] border-2 border-dashed border-white/28 bg-white/10 px-4 py-3.5 text-center font-poem text-[17px] leading-[1.85]">
              ای حافظ شیرازی، تو محرم هر رازی.
              <br />
              به شاخ نباتت قسم، هر چی صلاحه
              <br />
              برام آشکار کن.
            </p>
            <p className="text-center text-sm leading-[1.8] text-white/80">
              یه لحظه چشماتو ببند و نیت کن.
              <br />
              بعد انگشتت رو روی دکمه نگه دار.
            </p>
          </>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-center gap-3.5 pt-3 pb-[max(30px,env(safe-area-inset-bottom))]">
        <button
          type="button"
          data-testid="fal-ring"
          aria-label="نگه دار"
          aria-describedby="fal-ring-hint"
          className="touch-none select-none rounded-full outline-offset-4 [-webkit-touch-callout:none]"
          {...handlers}
        >
          <FalRing progress={hold.progress} />
        </button>
        <span id="fal-ring-hint" className="sr-only">
          برای باز شدن دیوان، دو ثانیه نگه دار (با فاصله یا اینتر هم می‌شه)
        </span>
        <button type="button" onClick={finish} className="sr-only focus:not-sr-only focus:rounded-full focus:bg-white/14 focus:px-4 focus:py-2 focus:text-sm focus:font-bold">
          باز کن
        </button>
        {opening ? (
          <p className="text-xs text-white/60">زودتر ول کنی، از اول شروع می‌شه.</p>
        ) : (
          <button type="button" data-testid="fal-with-friend" onClick={onFriend} className="inline-flex h-10 items-center gap-2 rounded-full bg-white/14 px-4 text-sm font-bold">
            <Glyph path={icons.users} size={18} width={2.2} />
            با یه دوست فال بگیر
          </button>
        )}
      </div>
    </div>
  );
}
