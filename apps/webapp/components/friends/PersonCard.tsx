"use client";

import { buttonsOf, friendCopy, isMain, titleOf, type FriendAction } from "../../lib/friends/friendship";
import { followTitle } from "../../lib/friends/follow";
import { leagueName } from "../../lib/friends/leaderboardLayout";
import type { PublicProfile } from "../../lib/friends/models";
import { useLibraryData } from "../../lib/library/browser";
import { standardParts } from "../../lib/me/avatarCatalogue";
import { persianDigits } from "../../lib/persian";
import { FaceCircle } from "../me/FaceCircle";
import { Button } from "../ui/Button";

function Chip({ children, className, testId }: { children: string; className: string; testId: string }) {
  return (
    <span data-testid={testId} className={`rounded-full px-2.5 py-[3px] text-xs font-bold ${className}`}>
      {children}
    </span>
  );
}

/** The card of a person's page (boards `PersonPublic`, `PersonPrivate`): face, name, @username and «<n> دوست» (only for a page that can be seen), the chips (a private page, the league, the favourite poets), then the buttons. */
export function PersonCard({
  profile,
  username,
  name,
  favouritePoets,
  isBusy,
  isFollowBusy,
  onFollow,
  onFriend,
  onMessage,
}: {
  profile: PublicProfile | undefined;
  username: string;
  name: string;
  /** The slugs of the poets of what they liked, the most often first. */
  favouritePoets: readonly string[];
  isBusy: boolean;
  isFollowBusy: boolean;
  onFollow: () => void;
  onFriend: (action: FriendAction) => void;
  onMessage: () => void;
}) {
  const { value: data } = useLibraryData();
  const canSee = profile?.canSeeActivity ?? true;
  const poets = favouritePoets.flatMap((slug) => data?.library.poet(slug)?.name ?? []).join(" و ");
  const showsFollow = profile?.canFollow === true && profile.friendship !== "friends";
  const friendship = profile?.friendship ?? "none";
  return (
    <div data-testid="person-card" className="flex flex-col items-center gap-2 rounded-[28px] bg-white px-4 py-[18px] shadow-[0_3px_12px_rgba(20,17,43,0.08)]">
      <FaceCircle parts={profile?.avatar ?? standardParts} size={104} padding={4} className="shadow-[0_4px_14px_rgba(20,17,43,0.18)]" />
      <h1 data-testid="person-name" className="max-w-full truncate text-[28px] leading-[1.3] text-ink">
        {name}
      </h1>
      <p className="flex gap-1 text-[13px] text-muted">
        <span dir="ltr">@{username}</span>
        {profile && canSee && (
          <>
            <span>·</span>
            <span data-testid="person-friends">{persianDigits(profile.friendsCount)} دوست</span>
          </>
        )}
      </p>
      <div className="flex flex-wrap justify-center gap-1.5">
        {!canSee && (
          <Chip testId="person-private-chip" className="bg-ink text-white">
            صفحه‌ی خصوصی
          </Chip>
        )}
        {profile?.league && (
          <Chip testId="person-league" className="bg-amber text-ink">
            {leagueName(profile.league.tier)}
          </Chip>
        )}
        {canSee && poets && (
          <Chip testId="person-poets" className="bg-lapis-tint text-lapis">
            {poets}
          </Chip>
        )}
      </div>
      <div className="flex w-full gap-2.5 pt-1.5">
        {friendship === "friends" && (
          <span data-testid="person-friend-chip" className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-track-light text-[15px] font-bold text-muted">
            {friendCopy.friends}
          </span>
        )}
        {showsFollow && (
          <Button variant={profile.following || friendship === "incoming" ? "ghost" : "primary"} className="flex-1" disabled={isFollowBusy} data-testid="person-follow" onClick={onFollow}>
            {followTitle(profile.following)}
          </Button>
        )}
        {buttonsOf(friendship).map((action) => (
          <Button key={action} variant={isMain(action) && !(showsFollow && action === "send") ? "primary" : "ghost"} className="flex-1" disabled={isBusy} data-testid={`person-${action}`} onClick={() => onFriend(action)}>
            {titleOf(action)}
          </Button>
        ))}
        {profile?.canMessage && (
          <Button variant="ghost" className="flex-1" data-testid="person-message" onClick={onMessage}>
            پیام بده
          </Button>
        )}
      </div>
    </div>
  );
}
