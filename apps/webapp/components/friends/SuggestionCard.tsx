"use client";

import Link from "next/link";
import { followTitle, whyLine } from "../../lib/friends/follow";
import { nameOf } from "../../lib/friends/models";
import type { SuggestionEntry } from "../../lib/friends/suggestions";
import { feedbackPrivate } from "../../lib/feedbackPrivate";
import { FacePerson } from "./FacePerson";
import { FriendButton } from "./FriendControl";

/** A person of the feed's carousel (board `EmptyHomeFriends`): face, name, why, and «دنبال کن». A tap on the face or name opens their page. */
export function SuggestionCard({ entry, busy, follow }: { entry: SuggestionEntry; busy: boolean; /** Follows (`true`) or stops following (`false`). */ follow: (on: boolean) => void }) {
  const { person, following } = entry;
  return (
    <div {...feedbackPrivate} className="flex w-[150px] shrink-0 flex-col items-center gap-1.5 rounded-3xl bg-white px-3 pt-3.5 pb-3 shadow-[0_4px_8px_rgba(20,17,43,0.08)]">
      <Link href={`/u/${person.username}`} data-testid={`suggestion-${person.username}`} className="flex flex-col items-center gap-1">
        <FacePerson parts={person.avatar} size={58} />
        <span className="max-w-full truncate text-sm font-bold text-ink">{nameOf(person)}</span>
        <span className="line-clamp-2 min-h-[2.6em] text-center text-[11px] leading-[1.3] text-muted">{whyLine(person.why)}</span>
      </Link>
      <FriendButton title={followTitle(following)} quiet={following} busy={busy} onPress={() => follow(!following)} testId={`suggestion-follow-${person.username}`} />
    </div>
  );
}
