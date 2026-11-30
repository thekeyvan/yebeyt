"use client";

import { useFalHistory } from "../../lib/fal/browser";
import { type FalEntry } from "../../lib/fal/history";
import { ghazalNumber, hafezGhazals } from "../../lib/fal/ghazal";
import { libraryData, useLoaded } from "../../lib/library/browser";
import { persianDigits } from "../../lib/persian";
import { useMarks } from "../../lib/reader/browser";
import { EmptyState } from "../empty/EmptyState";
import { BookmarkIcon } from "../ui/icons";
import { CloseIcon } from "../ui/icons";
import { FalHistoryArt } from "./art";
import { FalBar, FalRoundButton } from "./chrome";
import { useGame } from "../games/GameCover";
import { dayLine } from "./FalResult";

async function firstLines(): Promise<Map<string, string>> {
  const { library, indexes } = await libraryData();
  const hafez = library.bookAt("/hafez");
  return new Map(hafez ? hafezGhazals(hafez, await indexes.index(hafez)).map((poem) => [poem.path, poem.first]) : []);
}

function Row({ entry, first, open }: { entry: FalEntry; first?: string; open: () => void }) {
  const marks = useMarks();
  const kept = marks.contains("kept", entry.poemPath, 0);
  const number = ghazalNumber(entry.poemPath);
  const line = [dayLine(entry.date), number === undefined ? undefined : `غزل ${persianDigits(number)}`].filter(Boolean).join(" · ");
  return (
    <button type="button" data-testid="fal-row" onClick={open} className="flex items-center gap-3 rounded-[20px] bg-white p-3.5 text-start shadow-[0_2px_8px_rgba(20,17,43,0.06)]">
      <span className="flex flex-1 flex-col gap-1">
        <span className="font-poem text-[17px] leading-[1.7]">{first ?? " "}</span>
        <span className="text-xs text-[#8A8698]">{line}</span>
      </span>
      <span aria-hidden className={kept ? "text-lapis" : "text-ring"}>
        <BookmarkIcon size={18} lineWidth={2.2} fill={kept ? "currentColor" : undefined} />
      </span>
    </button>
  );
}

/** `FalHistory` (Fal/FalHistoryScreen.swift): «فال‌های من», the past fals of this browser with their day and ghazal, newest first; a row opens that fal's result. With none yet it is `EmptyFalHistory`. The wish is never written anywhere. */
export function FalHistoryScreen({ onOpen, onIntro }: { onOpen: (entry: FalEntry) => void; onIntro: () => void }) {
  const { entries } = useFalHistory();
  const { requestClose } = useGame();
  const { value: lines } = useLoaded(firstLines);
  if (entries.length === 0) {
    return (
      <div data-testid="fal-history-screen" className="flex h-full flex-col">
        <div className="flex items-center gap-2.5 px-5 pt-[calc(env(safe-area-inset-top)+8px)]">
          <FalRoundButton label="بستن" testId="fal-close" onClick={requestClose}>
            <CloseIcon size={18} lineWidth={2.6} />
          </FalRoundButton>
          <h1 className="font-title text-[26px] leading-[1.3]">فال‌های من</h1>
        </div>
        <div className="flex flex-1 items-center">
          <EmptyState title="هنوز فالی نگرفتی" message="فال‌هات اینجا می‌مونن، با روز و غزلش. نیتت هیچ‌جا نوشته نمی‌شه." action={{ label: "یه فال بگیر", onClick: onIntro }} picture={<FalHistoryArt />} />
        </div>
      </div>
    );
  }
  return (
    <div data-testid="fal-history-screen" className="flex h-full flex-col">
      <FalBar title="فال‌های من" subtitle="فقط روی همین گوشی، فقط برای خودت" />
      <div className="flex flex-col gap-2.5 overflow-y-auto px-5 pt-3.5 pb-6">
        {entries.map((entry) => (
          <Row key={`${entry.date} ${entry.poemPath}`} entry={entry} first={lines?.get(entry.poemPath)} open={() => onOpen(entry)} />
        ))}
        <p className="pt-1 text-center text-xs leading-[1.7] text-[#8A8698]">نیتت جایی نوشته نمی‌شه. فقط غزل و روزش می‌مونه.</p>
      </div>
    </div>
  );
}
