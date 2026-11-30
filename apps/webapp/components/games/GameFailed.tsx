"use client";

import { offlineGames } from "../../lib/games/offlineGames";
import { backgroundOf, nameOf, opening, type GameKind } from "../../lib/games/kinds";
import { icons, MuteArt, PoemFailedArt } from "../empty/art";
import { GameEmpty } from "./chrome";

/**
 * What a solo game says when its round could not start (board `EmptyGameFailed`) instead of closing without a word: گوش کن, which needs Ganjoor's recitations, says it
 * wants the internet; the others say they did not open. Both give «دوباره» and the games that work without the internet (Games/GameFailedView.swift).
 */
export function GameFailed({ kind, retry }: { kind: GameKind; retry: () => void }) {
  const listen = kind === "listen";
  return (
    <GameEmpty
      game={kind}
      title={listen ? "گوش کن اینترنت می‌خواد" : "این بازی الان باز نشد"}
      message={listen ? "خوانش‌ها از گنجور میان و الان نرسیدن. بازی‌های دیگه بدون اینترنت هم کار می‌کنن." : "نشد که این دور رو بسازم. بازی‌های دیگه الان هم کار می‌کنن؛ یه بار دیگه هم امتحان کن."}
      action={{ label: "دوباره", icon: icons.refresh, onClick: retry }}
      chips={{
        title: "اینا الان هم بازی می‌شن",
        items: offlineGames(kind).map((game) => ({ label: nameOf(game), color: backgroundOf(game)[0], href: (opening(game) as { page: string }).page })),
      }}
      picture={listen ? <MuteArt /> : <PoemFailedArt />}
    />
  );
}
