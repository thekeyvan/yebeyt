"use client";

import Link from "next/link";
import { cn } from "../../lib/cn";
import type { Services } from "../../lib/account/services";
import { useMyStats } from "../account/useMyStats";
import type { Badge } from "../../lib/me/badges";
import { newPlayerHint, newPlayerSummary } from "../../lib/me/newPlayer";
import { persianDigits } from "../../lib/persian";
import { Screen } from "../shell/Screen";

import { MeCard, MeHeader } from "./chrome";
import { BadgeSticker } from "./BadgeSticker";
import { BadgeStarIcon } from "./icons";
import { useBadges } from "./useBadges";
import { WithServices } from "./WithServices";

/** «نشان‌ها»: every badge with the rule that earns it (Me/Profile/BadgesScreen.swift). */
export function BadgesScreen() {
  return <WithServices>{(services) => <Badges services={services} />}</WithServices>;
}

function Badges({ services }: { services: Services }) {
  const badges = useBadges(services);
  const mine = useMyStats();
  const none = !badges.some((badge) => badge.earned);
  const count = `${persianDigits(badges.filter((badge) => badge.earned).length)} از ${persianDigits(badges.length)}`;
  return (
    <Screen header={<MeHeader title="نشان‌ها" subtitle={count} />}>
      {none ? <Locked badges={badges} points={mine.points} streak={mine.streak} /> : <List badges={badges} />}
    </Screen>
  );
}

function List({ badges }: { badges: Badge[] }) {
  return (
    <MeCard className="px-4 py-1">
      <ul className="divide-y divide-chip-border">
        {badges.map((badge) => (
          <li key={badge.id} data-testid={`badge-${badge.id}`} data-earned={badge.earned} className="flex items-center gap-3.5 py-3">
            <BadgeSticker badge={badge} />
            <div className="min-w-0 flex-1">
              <p className={cn("text-[15px] font-bold", badge.earned ? "text-ink" : "text-muted")}>{badge.title}</p>
              <p className="text-[13px] leading-[1.8] text-muted">{badge.rule}</p>
            </div>
            <span className="sr-only">{badge.earned ? "گرفتی" : "قفله"}</span>
          </li>
        ))}
      </ul>
    </MeCard>
  );
}

/** No badge yet (board `EmptyBadges`): how far the player is, and the badges as empty places with the rule that fills each; «اولین جورچین رو بزن» stays above the tab bar. */
function Locked({ badges, points, streak }: { badges: Badge[]; points: number; streak: number }) {
  return (
    <>
      <MeCard data-testid="first-badge" className="mb-3.5 flex items-center gap-3.5 rounded-3xl p-4">
        <span aria-hidden className="grid size-[60px] shrink-0 place-items-center rounded-full border-[5px] border-white bg-amber text-ink shadow-[0_12px_20px_rgba(20,17,43,0.26)]">
          <BadgeStarIcon size={28} lineWidth={0} fill="currentColor" />
        </span>
        <div className="flex min-w-0 flex-col gap-[3px]">
          <h2 className="pt-0.5 font-title text-xl leading-[1.4] text-ink">{newPlayerHint}</h2>
          <p className="text-xs text-muted">{newPlayerSummary(points, streak)}</p>
        </div>
      </MeCard>
      <ul data-testid="locked-badges" className="grid grid-cols-3 gap-x-2 gap-y-4 rounded-3xl bg-white/60 px-2.5 py-[18px]">
        {badges.map((badge) => (
          <li key={badge.id} data-testid={`badge-${badge.id}`} data-earned={badge.earned} className="flex flex-col items-center gap-1.5 text-center">
            <span aria-hidden className="grid size-16 place-items-center rounded-full border-[3px] border-dashed border-[#C9C5D3] pt-[3px] font-title text-[32px] text-[#C9C5D3]">
              ؟
            </span>
            <span className="text-xs font-bold leading-[1.6] text-ink">{badge.title}</span>
            <span className="text-[11px] leading-[1.6] text-[#8A8698]">{badge.rule}</span>
            <span className="sr-only">قفله</span>
          </li>
        ))}
      </ul>
      <div className="sticky bottom-[calc(88px+env(safe-area-inset-bottom)+8px)] mt-4 lg:bottom-4">
        <Link href="/games/jigsaw" data-testid="first-jigsaw" className="flex h-14 w-full items-center justify-center rounded-[20px] border-4 border-white bg-lapis pt-1 font-title text-[21px] leading-none text-white shadow-card">
          اولین جورچین رو بزن
        </Link>
      </div>
    </>
  );
}
