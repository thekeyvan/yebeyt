"use client";

import { useEffect, useState } from "react";
import type { FriendGames } from "../../lib/play/friendGames";
import { useStore } from "../../lib/library/browser";
import { ChallengeGoneArt, icons, OfflineArt } from "../empty/art";
import { GameEmpty, GameLoading } from "../games/chrome";

/** How long a game may be waited for before the screen says it did not come. */
const waitMs = 10_000;

/**
 * What مشاعره and رودررو show while their game is read: the busy page with the close button, and after an error or ten seconds the reason with a way out
 * («این بازی پیدا نشد یا تموم شده» with «برو به بازی‌ها», or «نرسید» with «دوباره») (Play/GameWaitingView.swift).
 */
export function GameWaiting({ games, gameId }: { games: FriendGames; gameId: string }) {
  useStore(games);
  const [timedOut, setTimedOut] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), waitMs);
    return () => clearTimeout(timer);
  }, [attempt]);
  const failure = games.loadFailure(gameId) ?? (timedOut ? "offline" : undefined);
  if (failure === "gone") {
    return <GameEmpty title="این بازی پیدا نشد یا تموم شده" message="بازی‌ها یه مدتی باز می‌مونن. شاید هم لینکش کامل نرسیده." action={{ label: "برو به بازی‌ها", href: "/games" }} picture={<ChallengeGoneArt />} />;
  }
  if (failure === "offline") {
    return (
      <GameEmpty
        title="نرسید"
        message="اینترنت نیست یا بازی الان باز نشد. یه بار دیگه امتحان کن."
        picture={<OfflineArt />}
        action={{
          label: "دوباره",
          icon: icons.refresh,
          onClick: () => {
            setTimedOut(false);
            setAttempt((count) => count + 1);
            void games.load(gameId);
          },
        }}
      />
    );
  }
  return <GameLoading>{null}</GameLoading>;
}
