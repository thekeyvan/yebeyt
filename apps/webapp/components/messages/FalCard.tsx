"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { falResultURL, falPairURL } from "../../lib/fal/routes";
import { TehranDay } from "../../lib/games/tehranDay";
import { useStore } from "../../lib/library/browser";
import { chatName, payloadOf, type ChatPerson, type Message } from "../../lib/messages/models";
import { plain } from "../../lib/library/normalize";
import { playCopy } from "../../lib/play/copy";
import { useServices } from "../account/useServices";
import { useFalResult } from "../fal/useFalResult";
import { toast } from "../ui/Toast";
import { clock } from "./ChatMessages";

const go = "rounded-xl bg-lapis px-[13px] pt-[7px] pb-[3px] font-title text-base text-white";

/**
 * The فال دونفره in a chat (Messages/FalCardView.swift). The result (`fal`, no sender) is a card with the couplet, «فال تو و سارا» and «ببین», which opens that fal's
 * result; the invitation (`fal_invite`) is a card with «بزن بریم», which takes the seat and opens the game (for the one who sent it, «ببین» opens the game that waits).
 * A fal already taken has no button on its invitation.
 */
export function FalCard({ message, other }: { message: Message; other: ChatPerson }) {
  const payload = payloadOf(message);
  if (payload?.event === "fal" && payload.path) return <Result message={message} other={other} path={payload.path} />;
  if (payload?.event === "fal_invite" && payload.gameId) return <Invitation message={message} other={other} gameId={payload.gameId} />;
  return null;
}

function Result({ message, other, path }: { message: Message; other: ChatPerson; path: string }) {
  const router = useRouter();
  const { value } = useFalResult(path);
  const first = value?.first;
  return (
    <div className="flex w-full flex-col items-center gap-1.5">
      <span className="text-xs text-muted">{`${clock(message)} · فال دونفره`}</span>
      <div data-testid={`fal-card-${message.id}`} className="flex w-[262px] max-w-full flex-col gap-2 rounded-[22px] border-[5px] border-white bg-amber px-3.5 py-3 text-ink shadow-[0_3px_24px_rgba(20,17,43,0.18)]">
        <h3 className="pt-[3px] text-xl leading-[1.3]">{playCopy.falTitle(chatName(other))}</h3>
        {first && (
          <p className="flex flex-col rounded-[14px] bg-white px-3 py-2 font-poem text-[15px] leading-[1.8]">
            <span>{plain(first.m1)}</span>
            <span>{plain(first.m2)}</span>
          </p>
        )}
        <div className="flex items-center gap-2">
          <span className="flex-1 text-xs">یه غزل برای هر دوتون</span>
          <button type="button" data-testid={`fal-card-open-${message.id}`} onClick={() => router.push(falResultURL(path, TehranDay.of(new Date(message.createdAt)).key))} className={go}>
            ببین
          </button>
        </div>
      </div>
    </div>
  );
}

function Invitation({ message, other, gameId }: { message: Message; other: ChatPerson; gameId: string }) {
  const router = useRouter();
  const games = useServices()?.games;
  useStore(games);
  const mine = message.fromMe;
  const taken = games?.game(gameId)?.status === "done";
  useEffect(() => {
    if (games && !taken) void games.load(gameId);
  }, [games, gameId, taken]);

  const open = () => router.push(falPairURL({ gameId, friend: other.username }));
  /** «بزن بریم»: takes the seat, then opens the game; a refusal («یکی دیگه زودتر اومده») is a toast. */
  async function join() {
    const failure = await games?.join(gameId);
    if (failure) toast(failure);
    else open();
  }
  const title = taken ? `فال دونفره با ${chatName(other)} · باز شد` : mine ? playCopy.invited("فال دونفره") : playCopy.invite(chatName(other), "فال دونفره");
  return (
    <div className={`flex w-full flex-col gap-1.5 ${mine ? "items-end" : "items-start"}`}>
      <span className="text-xs text-muted">{`${mine ? "تو" : chatName(other)} · ${clock(message)}`}</span>
      <div data-testid={`fal-invite-${message.id}`} className="flex w-[262px] max-w-full items-center gap-3 rounded-[22px] bg-white p-3.5 shadow-[0_3px_8px_rgba(20,17,43,0.14)]">
        <span className="flex-1 text-[13px] font-bold text-ink">{title}</span>
        {!taken && (
          <button type="button" data-testid={`fal-invite-go-${message.id}`} onClick={() => (mine ? open() : void join())} className={go}>
            {mine ? "ببین" : "بزن بریم"}
          </button>
        )}
      </div>
    </div>
  );
}
