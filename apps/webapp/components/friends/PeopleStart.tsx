"use client";

import Link from "next/link";
import { feedbackPrivate } from "../../lib/feedbackPrivate";
import { followTitle, whyLine } from "../../lib/friends/follow";
import { nameOf } from "../../lib/friends/models";
import type { SuggestionEntry } from "../../lib/friends/suggestions";
import { Glyph, icons } from "../empty/art";
import { FacePerson } from "./FacePerson";
import { FriendButton } from "./FriendControl";

/** One suggested person: face, name, why, and «دنبال کن»; the face and name open their page. */
function SuggestionRow({ entry, busy, follow }: { entry: SuggestionEntry; busy: boolean; follow: (on: boolean) => void }) {
  const { person, following } = entry;
  return (
    <div className="flex items-center gap-3 px-4 py-2">
      <Link href={`/u/${person.username}`} data-testid={`suggestion-${person.username}`} className="flex min-w-0 flex-1 items-center gap-3">
        <FacePerson parts={person.avatar} size={48} />
        <span className="flex min-w-0 flex-col items-start">
          <span className="max-w-full truncate text-[15px] font-bold text-ink">{nameOf(person)}</span>
          <span className="max-w-full truncate text-xs text-muted">{whyLine(person.why)}</span>
        </span>
      </Link>
      <FriendButton title={followTitle(following)} quiet={following} busy={busy} onPress={() => follow(!following)} testId={`suggestion-follow-${person.username}`} />
    </div>
  );
}

/**
 * What «پیدا کردن دوست» shows while the field is empty (board `PeopleStart`): the people it suggests to follow, and a row to send the invite link. The board's card to find
 * friends from contacts can't be on the web (Friends/PeopleStart.swift).
 */
export function PeopleStart({ entries, pending, follow }: { entries: readonly SuggestionEntry[]; pending: ReadonlySet<string>; follow: (username: string, on: boolean) => void }) {
  return (
    <div data-testid="people-start" className="flex flex-col gap-3.5">
      {entries.length > 0 && (
        <section {...feedbackPrivate} aria-labelledby="people-start-title" className="rounded-3xl bg-white pt-3.5 pb-1.5 shadow-[0_6px_11px_rgba(20,17,43,0.08)]">
          <h2 id="people-start-title" className="px-4 pb-1 font-ui text-sm font-bold text-ink">
            شاید بخوای دنبالشون کنی
          </h2>
          {entries.map((entry) => (
            <SuggestionRow key={entry.person.username} entry={entry} busy={pending.has(entry.person.username)} follow={(on) => follow(entry.person.username, on)} />
          ))}
        </section>
      )}
      <Link href="/me/invite" data-testid="people-start-invite" className="flex h-14 items-center gap-2.5 rounded-3xl border-[3px] border-dashed border-[#C9C5D3] px-4 text-sm font-bold text-ink">
        <span className="text-lapis">
          <Glyph path={icons.link} size={20} color="currentColor" />
        </span>
        دوستت هنوز نیومده؟ لینک دعوت بفرست
      </Link>
    </div>
  );
}
