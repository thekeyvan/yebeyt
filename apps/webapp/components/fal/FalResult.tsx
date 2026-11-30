"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { TehranDay } from "../../lib/games/tehranDay";
import { tehranNow } from "../../lib/games/debug";
import { type FalResult as Result } from "../../lib/fal/ghazal";
import { routeURL } from "../../lib/reader/route";
import { usePress } from "../../lib/motion";
import { Glyph, icons, Pill } from "../empty/art";
import { BigButton } from "../games/chrome";
import { MarkButton } from "../ui/MarkButton";
import { BookIcon, BookmarkIcon, PlayIcon } from "../ui/icons";
import { useMarkActions } from "../reader/useCoupletActions";
import { amberTint, Nabat } from "./art";
import { FalBar, FalRoundButton } from "./chrome";
import { FacePerson } from "../friends/FacePerson";
import { nameOf, type PersonShort } from "../../lib/friends/models";
import { playCopy } from "../../lib/play/copy";
import { useServices } from "../account/useServices";
import { useStore } from "../../lib/library/browser";
import { useFalResult } from "./useFalResult";

/** «امروز · ۲ آذر», or just the day for an older fal. */
export function dayLine(date: string): string {
  const day = TehranDay.fromKey(date);
  if (!day) return "";
  const { day: number, month } = day.stickerParts;
  return day.equals(TehranDay.of(tehranNow())) ? `امروز · ${number} ${month}` : `${number} ${month}`;
}

const tile = "flex flex-1 flex-col items-center gap-1.5 rounded-[18px] bg-white pt-3 pb-2.5 text-[13px] font-bold text-ink shadow-[0_2px_8px_rgba(20,17,43,0.06)]";

function Tile({ label, testId, onClick, children }: { label: string; testId: string; onClick: () => void; children: React.ReactNode }) {
  const press = usePress();
  return (
    <motion.button type="button" {...press} data-testid={testId} onClick={onClick} className={tile}>
      <span className="grid h-6 place-items-center text-lapis">{children}</span>
      {label}
    </motion.button>
  );
}

function Content({ result, onShare, onAgain, partner, onChat }: { result: Result; onShare: () => void; onAgain: () => void; partner?: PersonShort; onChat?: () => void }) {
  const router = useRouter();
  const actions = useMarkActions({ path: result.path, poet: "حافظ", title: result.tag, line: result.first }, 0);
  const open = (listen: boolean) => router.push(routeURL(result.path, 0, "scroll", { highlight: 0, listen }));
  return (
    <>
      <div className="flex flex-col gap-3.5 overflow-y-auto px-5 pt-7 pb-3">
        {partner && <Faces partner={partner} />}
        <div data-testid="fal-couplet" className="relative flex flex-col gap-1.5 rounded-[26px] bg-white px-5 pt-6 pb-[18px] shadow-[0_4px_14px_rgba(20,17,43,0.10)]">
          <span aria-hidden className="absolute -top-3.5 left-4 flex -rotate-6"><Pill text={result.tag} fill="#FF3D8B" color="#FFFFFF" size={12} /></span>
          <span aria-hidden className="absolute -top-[30px] left-[150px] flex -rotate-12"><Nabat height={58} /></span>
          <span className="pt-1 text-[11px] font-bold text-fire">بیتِ فالت</span>
          <span className="self-start font-poem text-[19px] leading-[1.9]">{result.first.m1}</span>
          <span className="self-end ps-[26px] font-poem text-[19px] leading-[1.9]">{result.first.m2}</span>
        </div>
        {result.reading && (
          <div data-testid="fal-reading" className="flex flex-col gap-1.5 rounded-[22px] border-s-[6px] border-amber px-4 py-3.5" style={{ background: amberTint }}>
            <span className="flex items-center gap-1.5 text-[13px] font-bold">
              <Glyph path={icons.sparkle} size={16} color="#FF4D24" width={3} />
              حافظ چی می‌گه؟
            </span>
            <span className="text-sm leading-[1.85]">{result.reading}</span>
          </div>
        )}
        <div className="flex gap-2.5">
          <Tile label="کل غزل" testId="fal-whole" onClick={() => open(false)}><BookIcon size={22} lineWidth={2.2} /></Tile>
          {result.canListen && <Tile label="بشنو" testId="fal-listen" onClick={() => open(true)}><PlayIcon size={20} /></Tile>}
          <MarkButton action="keep" label="نگه دار" selected={actions.kept} onPress={actions.keep} className={tile}>
            <span className="grid h-6 place-items-center text-lapis"><BookmarkIcon size={22} lineWidth={2.2} fill={actions.kept ? "currentColor" : undefined} /></span>
            <span className="text-[13px] font-bold">نگه دار</span>
          </MarkButton>
        </div>
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          onClick={() => open(false)}
          className="flex max-h-[130px] flex-col gap-0.5 overflow-hidden px-[18px] pt-1 text-start text-muted [mask-image:linear-gradient(to_bottom,black_30%,transparent)]"
        >
          {result.next.map((couplet, index) => (
            <span key={index} className="flex flex-col gap-0.5 font-poem text-base leading-[1.9]">
              <span className="self-start">{couplet.m1}</span>
              <span className="self-end">{couplet.m2}</span>
            </span>
          ))}
        </button>
      </div>
      <div className="mt-auto flex flex-col items-stretch gap-2.5 px-5 pt-2 pb-[max(30px,env(safe-area-inset-bottom))]">
        {partner ? (
          <>
            <BigButton compact data-testid="fal-to-messages" onClick={onChat}>برو به پیام‌ها</BigButton>
            <button type="button" data-testid="fal-share" onClick={onShare} className="py-1.5 text-sm font-bold text-lapis">کارتش رو بفرست</button>
          </>
        ) : (
          <>
            <BigButton compact data-testid="fal-share" onClick={onShare}>کارتش رو بفرست</BigButton>
            <button type="button" data-testid="fal-again" onClick={onAgain} className="py-1.5 text-sm font-bold text-lapis">برای یه نیت دیگه</button>
          </>
        )}
      </div>
    </>
  );
}

/** «یه غزل برای تو و سارا · توی پیام‌هاتون هم هست», with the two faces. */
function Faces({ partner }: { partner: PersonShort }) {
  const services = useServices();
  const mine = useStore(services?.avatar);
  return (
    <div data-testid="fal-pair-faces" className="flex items-center justify-center gap-2.5">
      <span className="flex">
        <FacePerson parts={partner.avatar} size={46} />
        <span className="-ms-3.5 flex">
          <FacePerson parts={mine ?? null} size={46} />
        </span>
      </span>
      <span className="text-[13px] text-[#4A4660]">یه غزل برای تو و {nameOf(partner)} · توی پیام‌هاتون هم هست</span>
    </div>
  );
}

/**
 * `FalResult`, back on paper (Fal/FalResultScreen.swift): the fal's couplet on the big card, what Hafez says, کل غزل · بشنو · نگه دار, the next couplets fading out, «کارتش رو
 * بفرست» and «برای یه نیت دیگه». With a `partner` it is `FalPairResult`: the title and the line under it name them, both faces show, and «برو به پیام‌ها» (the chat with them,
 * `onChat`) is the main button.
 */
export function FalResultScreen({ path, date, onShare, onAgain, partner, onChat }: { path: string; date: string; onShare: () => void; onAgain: () => void; partner?: PersonShort; onChat?: () => void }) {
  const { value } = useFalResult(path);
  return (
    <div data-testid="fal-result" className="flex h-full flex-col">
      <FalBar
        title={partner ? playCopy.falTitle(nameOf(partner)) : "فال تو"}
        subtitle={dayLine(date)}
        trailing={
          <FalRoundButton label="بفرست" testId="fal-share-top" onClick={onShare}>
            <Glyph path={icons.plane} size={20} color="currentColor" width={2.2} />
          </FalRoundButton>
        }
      />
      {value ? <Content result={value} onShare={onShare} onAgain={onAgain} partner={partner} onChat={onChat} /> : <div aria-busy className="flex-1" />}
    </div>
  );
}

