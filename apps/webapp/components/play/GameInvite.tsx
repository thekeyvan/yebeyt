"use client";

import { useEffect, useMemo, useState } from "react";
import type { Services } from "../../lib/account/services";
import type { PersonShort } from "../../lib/friends/models";
import { useStore } from "../../lib/library/browser";
import { cn } from "../../lib/cn";
import { playCopy } from "../../lib/play/copy";
import { GameInviteModel, type InviteState } from "../../lib/play/inviteModel";
import type { FriendGame } from "../../lib/play/models";
import { FacePerson } from "../friends/FacePerson";
import { PeoplePickSheet } from "../friends/PeoplePickSheet";
import { CheckIcon } from "../ui/icons";
import { toast } from "../ui/Toast";
import { ShareLinks } from "./ShareLinks";

/**
 * What a مشاعره or رودررو that waits for the second player shows to find one: three of my friends with «دعوت» (the game's card goes to their chat, and the row says
 * «دعوت شد»), «بیشتر» for anybody else, and the link to share (Play/GameInviteBlock.swift). The link is made already, so the share row shares in the press.
 */
export function GameInvite({ services, game }: { services: Services; game: FriendGame }) {
  const model = useMemo(() => new GameInviteModel(game.id, services.games, services.api), [game.id, services]);
  useStore(model);
  useStore(services.games);
  const [picking, setPicking] = useState(false);
  useEffect(() => void model.load(), [model]);

  async function invite(username: string) {
    const line = await model.invite(username);
    if (line !== undefined) toast(line);
  }

  const url = `https://${playCopy.gameLink(game.code)}`;
  return (
    <div data-testid="game-invite" className="flex w-full max-w-[420px] flex-col gap-3 rounded-3xl bg-white px-4 py-3.5 shadow-[0_3px_6px_rgba(20,17,43,0.08)]">
      <p className="text-[13px] font-bold text-ink">کی رو دعوت کنی؟</p>
      <div className="-mx-1 flex items-start gap-3.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">
        {model.people.map((person) => (
          <Person key={person.username} person={person} state={model.state(person.username)} invite={() => void invite(person.username)} />
        ))}
        <button type="button" data-testid="invite-more" onClick={() => setPicking(true)} className="flex shrink-0 flex-col items-center gap-1">
          <span className="grid size-[50px] place-items-center rounded-full border-2 border-dashed border-[#B9B4C6] text-[22px] text-muted">+</span>
          <span className="text-xs text-muted">بیشتر</span>
        </button>
      </div>
      <hr className="border-t border-dashed border-[#E6E1D6]" />
      <p className="text-[13px] font-bold text-ink">اپ رو نداره؟ لینک بفرست</p>
      <ShareLinks payload={{ text: playCopy.gameShare(playCopy.gameShareName(game.kind === "duel" ? "duel" : "mosh"), url), url }} />
      <PeoplePickSheet
        services={services}
        open={picking}
        onClose={() => setPicking(false)}
        title="کی رو دعوت کنی؟"
        invite
        testPrefix="invite-pick"
        choose={(person) => model.add(person)}
      />
    </div>
  );
}

function Person({ person, state, invite }: { person: PersonShort; state: InviteState; invite: () => void }) {
  const done = state === "invited";
  return (
    <div data-testid={`invite-person-${person.username}`} className="flex w-[76px] shrink-0 flex-col items-center gap-1">
      <FacePerson parts={person.avatar} size={50} />
      <span className="max-w-full truncate text-xs font-medium text-ink">{person.displayName?.trim() || person.username}</span>
      <button
        type="button"
        data-testid={`invite-${person.username}`}
        disabled={state !== "idle"}
        onClick={invite}
        className={cn("inline-flex min-h-7 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-bold", done ? "bg-[#ECE9F1] text-muted" : "bg-lapis text-white disabled:opacity-60")}
      >
        {done && <CheckIcon size={11} lineWidth={3.4} />}
        {done ? "دعوت شد" : "دعوت"}
      </button>
    </div>
  );
}
