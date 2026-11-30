"use client";

import { cn } from "../../lib/cn";
import type { Services } from "../../lib/account/services";
import { useMyStats } from "../account/useMyStats";
import { newPlayerHint, newPlayerSummary } from "../../lib/me/newPlayer";
import { ActionButton } from "../empty/EmptyState";
import { Screen } from "../shell/Screen";

import { MeCard, MeHeader } from "./chrome";
import { BadgeSticker } from "./BadgeSticker";
import { useBadges } from "./useBadges";
import { WithServices } from "./WithServices";

/** «نشان‌ها»: every badge with the rule that earns it (Me/Profile/BadgesScreen.swift). */
export function BadgesScreen() {
  return <WithServices>{(services) => <Badges services={services} />}</WithServices>;
}

function Badges({ services }: { services: Services }) {
  const badges = useBadges(services);
  const mine = useMyStats();
  return (
    <Screen header={<MeHeader title="نشان‌ها" />}>
      {!badges.some((badge) => badge.earned) && (
        <MeCard data-testid="first-badge" className="mb-3.5 flex flex-col items-center gap-2 p-4 text-center">
          <h2 className="font-title text-[22px] leading-[1.4] text-ink">{newPlayerHint}</h2>
          <p className="text-[13px] text-muted">{newPlayerSummary(mine.points, mine.streak)}</p>
          <ActionButton action={{ label: "اولین جورچین رو بزن", href: "/games/jigsaw" }} />
        </MeCard>
      )}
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
    </Screen>
  );
}
