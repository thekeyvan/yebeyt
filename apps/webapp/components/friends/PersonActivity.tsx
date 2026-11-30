"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { activityLine, coupletRoute } from "../../lib/friends/feedText";
import type { ActivityItem, ActivityKind, PublicProfile } from "../../lib/friends/models";
import { activityId, type PersonModel } from "../../lib/friends/person";
import { useLibraryData, useStore } from "../../lib/library/browser";
import { earnedBadges } from "../../lib/me/badges";
import { routeURL } from "../../lib/reader/route";
import { CoupletPlaceholder } from "../empty/CoupletPlaceholder";
import { EmptyCard } from "../empty/EmptyState";
import { BadgeTile } from "../me/BadgeSticker";
import { MeCard } from "../me/chrome";
import { useDivanEntries } from "../me/useDivanEntries";
import { Segmented } from "../ui/Segmented";
import { Busy, Note } from "./chrome";
import { useEndOfList } from "./useEndOfList";

type Tab = ActivityKind | "badges";

/** A line of someone's page: a couplet they liked or reposted (tap to read it) with what they did and when, or a daily puzzle. */
function ActivityRow({ item, now }: { item: ActivityItem; now: Date }) {
  const route = item.key ? coupletRoute(item.key) : undefined;
  const { entries } = useDivanEntries(route && item.key ? [{ key: item.key }] : []);
  const { value: data } = useLibraryData();
  const entry = entries[0];
  const poet = (entry && data?.library.poet(entry.poetSlug)?.name) ?? "";
  return (
    <MeCard data-testid="activity-item" className="flex flex-col gap-2 px-4 pt-3.5 pb-3">
      {route && !entry && <CoupletPlaceholder source={[poet, data?.library.bookContaining(route.path)?.title].filter(Boolean).join(" · ")} />}
      {route && entry && (
        <Link href={routeURL(route.path, route.couplet, "couplet")} data-testid="activity-couplet" className="flex flex-col items-start font-poem text-base leading-[2.1] text-ink">
          <span>{entry.couplet.m1}</span>
          {entry.couplet.m2 && <span>{entry.couplet.m2}</span>}
        </Link>
      )}
      <p className="flex text-xs text-muted">
        <span className="flex-1">{activityLine(item, now)}</span>
        {poet && <span>{poet}</span>}
      </p>
    </MeCard>
  );
}

/** One kind of what they show: the lines newest first, a page at a time; or why there is none. */
function ActivityList({ model, kind, name, now }: { model: PersonModel; kind: ActivityKind; name: string; now: Date }) {
  const { items, phase } = useStore(model)![kind];
  const end = useEndOfList(items.length ? activityId(items[items.length - 1]!) : "", () => void model.loadMore(kind));
  if (phase === "idle") return <Busy />;
  if (phase === "hidden") return <Note testId="activity-hidden">{name} این رو نشون نمی‌ده.</Note>;
  if (phase === "failed") return <EmptyCard title="نرسید" message="این بخش الان نیومد." action={{ label: "دوباره", onClick: () => void model.loadActivity(kind) }} />;
  if (items.length === 0) return <Note testId="activity-empty">{kind === "reactions" ? "هنوز بیتی نپسندیده یا بازنشر نکرده." : "هنوز معمایی حل نکرده."}</Note>;
  return (
    <div data-testid={`activity-${kind}`} className="flex flex-col gap-2.5">
      {items.map((item) => (
        <ActivityRow key={activityId(item)} item={item} now={now} />
      ))}
      <div ref={end} />
    </div>
  );
}

/** «نشان‌ها»: the badges they earned that the server can tell, with the app's own badge art and names. */
function PersonBadges({ ids }: { ids: readonly string[] }) {
  const badges = earnedBadges(ids);
  if (badges.length === 0) return <Note testId="badges-empty">هنوز نشانی نگرفته.</Note>;
  return (
    <MeCard data-testid="person-badges" className="px-3 pt-3.5 pb-3">
      <ul className="flex gap-1.5">
        {badges.map((badge) => (
          <BadgeTile key={badge.id} badge={badge} />
        ))}
      </ul>
    </MeCard>
  );
}

/** The tabs under a page that can be seen: پسندیده‌ها · معماها · نشان‌ها (board `PersonPublic`). */
export function PersonTabs({ model, profile, name }: { model: PersonModel; profile: PublicProfile; name: string }) {
  const [tab, setTab] = useState<Tab>("reactions");
  const [now] = useState(() => new Date());
  const state = useStore(model)!;
  // Both lists are asked for when the page opens (the favourite poets come from the likes), and again when what was hidden may have been opened (a friendship began).
  useEffect(() => {
    void model.loadActivity("reactions");
    void model.loadActivity("daily");
  }, [model, state.reactions.phase === "idle", state.daily.phase === "idle"]);
  return (
    <div className="flex flex-col gap-3">
      <Segmented
        value={tab}
        onValueChange={setTab}
        look="divan"
        label={`صفحه‌ی ${name}`}
        options={[
          { value: "reactions", label: "پسندیده‌ها" },
          { value: "daily", label: "معماها" },
          { value: "badges", label: "نشان‌ها" },
        ]}
      />
      {tab === "badges" ? <PersonBadges ids={profile.badges} /> : <ActivityList model={model} kind={tab} name={name} now={now} />}
    </div>
  );
}
