"use client";

import { useEffect, useMemo, useState } from "react";
import type { Services } from "../../lib/account/services";
import { FriendsListModel } from "../../lib/friends/friendsList";
import { useStore } from "../../lib/library/browser";
import { nameOf } from "../../lib/friends/models";
import { LoadFailed, offlineLine } from "../empty/OfflineState";
import { useEndOfList } from "../friends/useEndOfList";
import { ChatFace } from "../messages/ChatFace";
import { Sheet } from "../ui/Sheet";
import { toast } from "../ui/Toast";

/**
 * «پیام‌ها» on the fal's card: the friends to send the couplet to (the same list as «دوستا», without the people I blocked) (Fal/FalSendSheet.swift). The couplet goes
 * as a message (a couplet card, with no name and no wish), without leaving the fal; an account is asked for before this opens. A list that did not come says so as
 * the other screens do (`LoadFailed`).
 */
export function FalSendSheet({ services, couplet, open, close }: { services: Services; couplet: string; open: boolean; close: () => void }) {
  const model = useMemo(() => new FriendsListModel(services.api), [services]);
  const { people, phase } = useStore(model)!;
  useStore(services.friends.blocked);
  const { blocked } = services.friends;
  const visible = blocked.visible(people, (person) => person.username);
  const endRef = useEndOfList(visible.at(-1)?.username, () => void model.loadMore(blocked));
  const [sending, setSending] = useState<string>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    if (open) void model.load();
  }, [open, model]);

  async function send(username: string, name: string) {
    setSending(username);
    setFailure(undefined);
    const line = await services.messages.sendCouplet(couplet, username);
    setSending(undefined);
    if (line) return setFailure(line);
    close();
    toast(`برای ${name} فرستاده شد`);
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && close()} title="به کی بفرستم؟">
      <div className="flex max-h-[60dvh] w-full flex-col gap-2 overflow-y-auto">
        {failure && (
          <p role="alert" data-testid="fal-send-failure" className="text-[13px] font-medium text-fire">
            {failure}
          </p>
        )}
        {phase.kind === "failed" && <LoadFailed phase={phase} offlineMessage={offlineLine("دوستات")} retry={() => void model.load()} />}
        {phase.kind === "loaded" && visible.length === 0 && <p className="text-sm text-muted">هنوز دوستی نداری که بشه براش فرستاد.</p>}
        {visible.map((person) => (
          <button
            key={person.username}
            type="button"
            data-testid={`fal-send-to-${person.username}`}
            disabled={sending !== undefined}
            onClick={() => void send(person.username, nameOf(person))}
            className="flex w-full items-center gap-3 rounded-[18px] bg-white px-3.5 py-2 text-start shadow-[0_3px_6px_rgba(20,17,43,0.06)] disabled:opacity-50"
          >
            <ChatFace parts={person.avatar} size={44} />
            <span className="flex-1 text-[15px] font-medium text-ink">{nameOf(person)}</span>
          </button>
        ))}
        <div ref={endRef} aria-hidden className="h-px" />
      </div>
    </Sheet>
  );
}
