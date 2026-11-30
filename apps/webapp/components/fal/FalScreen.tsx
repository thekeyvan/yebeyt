"use client";

import { useState } from "react";
import { falHistory } from "../../lib/fal/browser";
import type { FalEntry } from "../../lib/fal/history";
import { tehranNow } from "../../lib/games/debug";
import { TehranDay } from "../../lib/games/tehranDay";
import { GameLayer } from "../games/GameCover";
import { FalHistoryScreen } from "./FalHistory";
import { FalIntro } from "./FalIntro";
import { FalResultScreen } from "./FalResult";
import { FalShareScreen } from "./FalShare";

/** Where the fal opens: the intro, or the list of past fals. */
export type FalStart = "intro" | "history";

type Stage = { kind: "intro" } | { kind: "history" } | { kind: "result"; entry: FalEntry } | { kind: "share"; path: string };

/** «فال حافظ» in front of the tabs, as one cover like a game (Fal/FalHost.swift): the intro and its ring, the result, the card to share and the list of past fals. The whole ghazal is the reader, opened over this cover. */
export function FalScreen({ modal, start }: { modal: boolean; start: FalStart }) {
  const [stage, setStage] = useState<Stage>({ kind: start });
  const today = () => TehranDay.of(tehranNow());
  return (
    <GameLayer modal={modal}>
      <div key={stage.kind} className="h-full">
        {stage.kind === "intro" && (
          <FalIntro
            onHistory={() => setStage({ kind: "history" })}
            onOpened={(path) => {
              falHistory().add(path, today());
              setStage({ kind: "result", entry: { date: today().key, poemPath: path } });
            }}
          />
        )}
        {stage.kind === "history" && <FalHistoryScreen onOpen={(entry) => setStage({ kind: "result", entry })} onIntro={() => setStage({ kind: "intro" })} />}
        {stage.kind === "result" && <FalResultScreen path={stage.entry.poemPath} date={stage.entry.date} onShare={() => setStage({ kind: "share", path: stage.entry.poemPath })} onAgain={() => setStage({ kind: "intro" })} />}
        {stage.kind === "share" && <FalShareScreen path={stage.path} />}
      </div>
    </GameLayer>
  );
}
