"use client";

import Link from "next/link";
import { useState } from "react";
import { DivanCards } from "./DivanCard";
import { useLibraryData, useStore, type LibraryData } from "../../lib/library/browser";
import { groupings, filterEntries, groupSections, type DivanEntry, type DivanGrouping, type DivanSection } from "../../lib/me/divanLogic";
import { persianDigits } from "../../lib/persian";
import { useMarks } from "../../lib/reader/browser";
import type { Services } from "../../lib/account/services";
import { PoetCircle } from "../library/PoetCircle";
import { SearchBox } from "../library/chrome";
import { normalize } from "../../lib/library/normalize";
import { CoupletPlaceholder } from "../empty/CoupletPlaceholder";
import { EmptyState } from "../empty/EmptyState";
import { DivanArt, SearchArt, Glyph, icons } from "../empty/art";
import { startText } from "../../lib/emptyBoard";
import { Screen } from "../shell/Screen";
import { Segmented } from "../ui/Segmented";
import { SegmentPage } from "../ui/SegmentPage";
import { toast } from "../ui/Toast";
import { MeCard, MeHeader } from "./chrome";
import { CloudOffIcon, LockIcon } from "./icons";
import { PoetChips } from "./PoetChips";
import { useDivanEntries } from "./useDivanEntries";
import { WithServices } from "./WithServices";

/** What the chip says of who sees the divan. */
const audienceLabel = { everyone: "همه", friends: "دوستا", me: "فقط من" } as const;

/** دیوانِ من: the kept couplets, with search, grouping by poet, topic or newest, and poet chips (Me/Divan/DivanScreen.swift). */
export function DivanScreen() {
  return <WithServices>{(services) => <Divan services={services} />}</WithServices>;
}

function Divan({ services }: { services: Services }) {
  const marks = useMarks();
  const privacy = useStore(services.privacy);
  const { value: data } = useLibraryData();
  const [query, setQuery] = useState(() => startText("EmptyDivanNone", "ماه"));
  const [grouping, setGrouping] = useState<DivanGrouping>("poet");
  const [poet, setPoet] = useState<string>();
  const kept = marks.keptItems();
  const { entries: loaded, missing: loadedMissing, loading } = useDivanEntries(kept);
  // What the divan holds now: a couplet taken out stays out of the lists at once, without waiting for a reload.
  const keptKeys = marks.keys("kept");
  const entries = loaded.filter((entry) => keptKeys.has(entry.key));
  const absent = loadedMissing.filter((entry) => keptKeys.has(entry.key));
  // The couplets that haven't come can't be searched, so a search hides them.
  const placeholders = normalize(query) === "" ? absent.filter((entry) => poet === undefined || entry.poetSlug === poet) : [];
  const poetName = (slug: string) => data?.library.poet(slug)?.name ?? slug;
  const shown = filterEntries(entries, query, poet, poetName);
  const sections = groupSections(shown, grouping, data?.library.moods ?? [], poetName);
  const unkeep = ({ path, index }: DivanEntry) => marks.toggleKept(path, index, (text, undo) => toast(text, undo));
  const audience = privacy?.keptAudience ?? "friends";
  return (
    <Screen
      header={
        <MeHeader title="دیوانِ من" subtitle={`${persianDigits(kept.length)} بیت`}>
          <Link href="/me/privacy" data-testid="divan-visibility" className="flex h-8 items-center gap-1.5 rounded-full bg-white px-[11px] text-xs font-bold text-muted">
            {audience === "me" && <LockIcon size={14} lineWidth={2.4} />}
            {audienceLabel[audience]}
          </Link>
        </MeHeader>
      }
    >
      <div className="flex flex-col gap-3.5">
        {entries.length === 0 && absent.length === 0 && !loading ? (
          <div data-testid="divan-empty">
            <EmptyState
              className="pt-2"
              picture={<DivanArt />}
              title="دیوانت هنوز خالیه"
              message="هر جا یه بیت به دلت نشست، «نگه دار» رو بزن تا اینجا بمونه؛ با معنیش، فقط برای خودت."
              extra={<KeepExample />}
              action={{ label: "بیت امروز رو ببین", href: "/" }}
              link={{ label: "برو کاوش", href: "/explore" }}
            />
          </div>
        ) : (
          <>
            {absent.length > 0 && (
              <div className="flex items-center gap-2.5 rounded-[18px] bg-ink p-3.5 text-white">
                <p data-testid="divan-offline" className="flex-1 text-[13px] font-medium leading-[1.9]">
                  اینترنت نیست. متن {persianDigits(absent.length)} تا از بیت‌هات هنوز روی این گوشی نیومده؛ وصل که بشی، خودش میاد.
                </p>
                <Glyph path={icons.cloudOff} size={22} width={2.2} />
              </div>
            )}
            <SearchBox value={query} onChange={setQuery} placeholder="توی دیوانت بگرد: یه کلمه، یه شاعر…" />
            <div className="flex items-center gap-2.5">
              <span className="text-[13px] font-bold text-muted">دسته‌بندی:</span>
              <div className="flex-1">
                <Segmented value={grouping} onValueChange={setGrouping} options={groupings} label="دسته‌بندی" look="divan" />
              </div>
            </div>
            <PoetChips entries={entries} poet={poet} onPoet={setPoet} library={data?.library} />
            {shown.length === 0 && entries.length > 0 && placeholders.length === 0 && (
              <EmptyState
                typed
                className="pt-2"
                picture={<SearchArt />}
                title={`توی دیوانت «${query.trim()}» نیست`}
                message={`${persianDigits(entries.length)} بیت داری، ولی هیچ‌کدوم این کلمه رو ندارن.`}
                action={{ label: "توی همه‌ی شعرها بگرد", href: `/explore/search?q=${encodeURIComponent(query.trim())}` }}
                link={{ label: "پاک کن", onClick: () => setQuery("") }}
              />
            )}
            <SegmentPage value={grouping} order={groupings.map(({ value }) => value)}>
              <div className="flex flex-col gap-[18px]">
                {sections.map((section) => (
                  <Section key={section.id} section={section} onPoet={setPoet} data={data} onUnkeep={unkeep} />
                ))}
              </div>
            </SegmentPage>
            {placeholders.map((entry) => (
              <div key={entry.key} data-testid={`divan-missing-${entry.key}`} className="flex items-start gap-2.5">
                <div className="flex-1">
                  <CoupletPlaceholder source={[poetName(entry.poetSlug), data?.library.bookContaining(entry.path)?.title].filter(Boolean).join(" · ")} />
                </div>
                <span className="pt-3.5 text-[#8A8698]" aria-hidden>
                  <CloudOffIcon size={20} lineWidth={2} />
                </span>
              </div>
            ))}
          </>
        )}
      </div>
    </Screen>
  );
}

function Section({ section, onPoet, data, onUnkeep }: { section: DivanSection; onPoet: (slug: string) => void; data: LibraryData | undefined; onUnkeep: (entry: DivanEntry) => void }) {
  const known = section.poetSlug ? data?.library.poet(section.poetSlug) : undefined;
  return (
    <section aria-label={section.title || undefined} className="flex flex-col gap-2">
      {section.title && (
        <div className="flex items-center gap-2">
          {known && <PoetCircle poet={known} size={30} border={2} />}
          <h2 className="pt-[3px] text-xl leading-[1.3] text-ink">{section.title}</h2>
          <span className="text-xs text-muted">{persianDigits(section.entries.length)} بیت</span>
          {section.poetSlug && (
            <button type="button" data-testid={`poet-all-${section.poetSlug}`} onClick={() => onPoet(section.poetSlug!)} className="ms-auto text-[13px] font-bold text-lapis">
              همه
            </button>
          )}
        </div>
      )}
      <DivanCards entries={section.entries} now={new Date()} onUnkeep={onUnkeep} />
    </section>
  );
}

/** «بنی آدم اعضای یکدیگرند» with the «نگه دار» sticker, as it is under a couplet in the reader. */
function KeepExample() {
  return (
    <MeCard className="flex w-full items-center gap-2.5 rounded-[20px] px-4 py-3 shadow-[0_2px_8px_rgba(20,17,43,0.06)]">
      <div className="flex flex-1 flex-col text-start">
        <span className="font-poem text-[15px] leading-[1.8] text-ink">بنی آدم اعضای یکدیگرند</span>
        <span className="text-[11px] text-[#8A8698]">هر جا این رو دیدی ←</span>
      </div>
      <span aria-hidden className="flex -rotate-[4deg] items-center gap-1.5 rounded-[14px] border-[3px] border-white bg-lapis px-2.5 py-1 text-[13px] font-bold text-white shadow-[0_12px_20px_rgba(20,17,43,0.26)]">
        <Glyph path={icons.bookmark} size={15} width={2.2} />
        نگه دار
      </span>
    </MeCard>
  );
}
