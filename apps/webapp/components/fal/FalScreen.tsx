"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { falHistory } from "../../lib/fal/browser";
import { trackEvent } from "../../lib/stats";
import type { FalEntry } from "../../lib/fal/history";
import { tehranNow } from "../../lib/games/debug";
import { TehranDay } from "../../lib/games/tehranDay";
import type { PersonShort } from "../../lib/friends/models";
import { toast } from "../ui/Toast";
import { useAccount } from "../account/AccountProvider";
import { useServices } from "../account/useServices";
import { useStore } from "../../lib/library/browser";
import { GameLayer, useGame } from "../games/GameCover";
import { GameLoading } from "../games/chrome";
import { useSignedInServices } from "../play/useGuarded";
import { FalFriend } from "./FalFriend";
import { FalHistoryScreen } from "./FalHistory";
import { FalIntro } from "./FalIntro";
import { FalPair, type FalPairStart } from "./FalPair";
import { FalResultScreen } from "./FalResult";
import { FalShareScreen } from "./FalShare";

/** Where the fal opens: the intro, the list of past fals, a فال دونفره (a friend, or a game that exists), or a fal's result with the day it was taken. */
export type FalStart = "intro" | "history" | { pair: FalPairStart } | { result: { path: string; date?: string } };

type Stage =
  | { kind: "intro" }
  | { kind: "history" }
  | { kind: "result"; entry: FalEntry }
  | { kind: "share"; path: string }
  | { kind: "friend" }
  | { kind: "pair"; start: FalPairStart; fromList: boolean }
  | { kind: "pairResult"; path: string; friend: PersonShort };

const today = () => TehranDay.of(tehranNow());

function firstStage(start: FalStart): Stage {
  if (start === "intro" || start === "history") return { kind: start };
  if ("pair" in start) return { kind: "pair", start: start.pair, fromList: false };
  return { kind: "result", entry: { date: start.result.date ?? today().key, poemPath: start.result.path } };
}

/** «فال حافظ» in front of the tabs, as one cover like a game (Fal/FalHost.swift): the intro and its ring, the result, the card to share and the list of past fals, and the فال دونفره (the friend to take it with, both holding, their result). The whole ghazal is the reader, opened over this cover. */
export function FalScreen({ modal, start }: { modal: boolean; start: FalStart }) {
  return (
    <GameLayer modal={modal}>
      <Stages start={start} />
    </GameLayer>
  );
}

function Stages({ start }: { start: FalStart }) {
  const [stage, setStage] = useState<Stage>(() => firstStage(start));
  const account = useAccount();
  const router = useRouter();
  const { modal, requestClose } = useGame();
  const services = useServices();
  const keyed = stage.kind === "pair" ? `pair ${stage.start.gameId ?? stage.start.friend?.username ?? ""}` : stage.kind;

  /** «برو به پیام‌ها»: finds or makes the chat, then it takes the cover's place; a chat that cannot be opened says why. */
  async function openChat(friend: PersonShort) {
    const opened = await services?.messages.openChat(friend.username);
    if (!opened) return;
    if ("error" in opened) return toast(opened.error);
    const url = `/messages/${friend.username}`;
    if (modal) router.replace(url);
    else window.location.replace(url);
  }

  return (
    <div key={keyed} className="h-full">
      {stage.kind === "intro" && (
        <FalIntro
          onHistory={() => setStage({ kind: "history" })}
          onFriend={() => account.require("fal", () => setStage({ kind: "friend" }))}
          onOpened={(path) => {
            falHistory().add(path, today());
            trackEvent("fal-done");
            setStage({ kind: "result", entry: { date: today().key, poemPath: path } });
          }}
        />
      )}
      {stage.kind === "history" && <FalHistoryScreen onOpen={(entry) => setStage({ kind: "result", entry })} onIntro={() => setStage({ kind: "intro" })} />}
      {stage.kind === "result" && <FalResultScreen path={stage.entry.poemPath} date={stage.entry.date} onShare={() => setStage({ kind: "share", path: stage.entry.poemPath })} onAgain={() => setStage({ kind: "intro" })} />}
      {stage.kind === "share" && <FalShareScreen path={stage.path} />}
      {stage.kind === "friend" && <Friend onClose={() => setStage({ kind: "intro" })} onPair={(pair) => setStage({ kind: "pair", start: pair, fromList: true })} />}
      {stage.kind === "pair" && (
        <Pair
          start={stage.start}
          onClose={stage.fromList ? () => setStage({ kind: "friend" }) : requestClose}
          onOpened={(path, friend) => {
            falHistory().add(path, today());
            trackEvent("fal-pair-done");
            setStage({ kind: "pairResult", path, friend });
          }}
        />
      )}
      {stage.kind === "pairResult" && (
        <FalResultScreen
          path={stage.path}
          date={today().key}
          partner={stage.friend}
          onChat={() => void openChat(stage.friend)}
          onShare={() => setStage({ kind: "share", path: stage.path })}
          onAgain={() => setStage({ kind: "intro" })}
        />
      )}
    </div>
  );
}

function Friend({ onClose, onPair }: { onClose: () => void; onPair: (start: FalPairStart) => void }) {
  const services = useSignedInServices("fal");
  return services ? <FalFriend services={services} onClose={onClose} onInvite={(friend) => onPair({ friend })} onWait={(game) => onPair({ gameId: game.id })} /> : <GameLoading>{null}</GameLoading>;
}

function Pair({ start, onClose, onOpened }: { start: FalPairStart; onClose: () => void; onOpened: (path: string, friend: PersonShort) => void }) {
  const services = useSignedInServices("fal");
  useStore(services?.session);
  return services ? <FalPair services={services} start={start} onClose={onClose} onOpened={onOpened} /> : <GameLoading>{null}</GameLoading>;
}
