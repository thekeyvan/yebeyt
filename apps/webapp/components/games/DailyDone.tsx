"use client";

import { useEffect, useState } from "react";
import { useGameStats } from "../../lib/games/browser";
import { countdownText } from "../../lib/games/countdown";
import type { DailyPuzzle } from "../../lib/games/dailyPuzzle";
import type { DailyRecord } from "../../lib/games/letterMarks";
import { persianDigits } from "../../lib/persian";
import { routeURL } from "../../lib/reader/route";
import { DoneArt } from "../empty/art";
import { GameEmpty } from "./chrome";

/** «معمای بعدی · فردا، برای همه با هم» and the time left, ticking each second. */
function Countdown() {
  const stats = useGameStats();
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((count) => count + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="mt-1 flex w-full items-center justify-between rounded-[22px] bg-ink px-[18px] py-3.5 text-white">
      <span className="flex flex-col gap-0.5 text-start">
        <span className="text-[13px] text-white/70">معمای بعدی</span>
        <span className="text-[13px] font-bold">فردا، برای همه با هم</span>
      </span>
      <span dir="ltr" data-testid="daily-countdown" className="pt-1 font-title text-[30px] leading-none tracking-[1px]">
        {countdownText(stats.secondsUntilNextDay)}
      </span>
    </div>
  );
}

/**
 * What معمای امروز shows when it is opened after it was solved (board `EmptyDailyDone`): the check, the points, the clock to tomorrow's puzzle, «یه بازی دیگه» and
 * «کل بیت رو بخون» (Games/DailyDoneView.swift). The browser keeps no record of which friends solved it, so that line is left out.
 */
export function DailyDone({ puzzle, record }: { puzzle: DailyPuzzle; record: DailyRecord }) {
  const stats = useGameStats();
  return (
    <GameEmpty
      game="daily"
      title="امروز رو حل کردی!"
      message={`با ${persianDigits(record.tries.length)} فرصت. رشته‌ات شد ${persianDigits(stats.streak)} روز، فردا هم بیا که نشکنه.`}
      action={{ label: "یه بازی دیگه", href: "/games/catalog" }}
      link={{ label: "کل بیت رو بخون", href: routeURL(puzzle.couplet.poem, puzzle.couplet.index, "couplet") }}
      picture={<DoneArt points={record.points} />}
      extra={<Countdown />}
    />
  );
}
