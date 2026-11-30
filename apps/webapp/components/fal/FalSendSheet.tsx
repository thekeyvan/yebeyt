"use client";

import { useEffect, useState } from "react";
import type { Services } from "../../lib/account/services";
import { chatName, type ChatPerson } from "../../lib/messages/models";
import { ChatFace } from "../messages/ChatFace";
import { Sheet } from "../ui/Sheet";
import { toast } from "../ui/Toast";

/**
 * «پیام‌ها» on the fal's card: the friends to send the couplet to (Fal/FalSendSheet.swift). The couplet goes as a message (a couplet card, with no name and no wish),
 * without leaving the fal; an account is asked for before this opens.
 */
export function FalSendSheet({ services, couplet, open, close }: { services: Services; couplet: string; open: boolean; close: () => void }) {
  const [friends, setFriends] = useState<ChatPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState<string>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    if (!open) return;
    let current = true;
    (async () => {
      const found: ChatPerson[] = [];
      try {
        let next: string | undefined;
        do {
          const page = await services.api.friends(next);
          found.push(...page.items.map(({ username, displayName, avatar }) => ({ username, displayName, avatar, online: null })));
          next = page.nextCursor ?? undefined;
        } while (next !== undefined);
      } catch {
        // What was read is listed.
      }
      if (current) {
        setFriends(found);
        setLoading(false);
      }
    })();
    return () => {
      current = false;
    };
  }, [open, services]);

  async function send(person: ChatPerson) {
    setSending(person.username);
    setFailure(undefined);
    const line = await services.messages.sendCouplet(couplet, person.username);
    setSending(undefined);
    if (line) return setFailure(line);
    close();
    toast(`برای ${chatName(person)} فرستاده شد`);
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && close()} title="به کی بفرستم؟">
      <div className="flex max-h-[60dvh] w-full flex-col gap-2 overflow-y-auto">
        {failure && (
          <p role="alert" data-testid="fal-send-failure" className="text-[13px] font-medium text-fire">
            {failure}
          </p>
        )}
        {friends.length === 0 && !loading && <p className="text-sm text-muted">هنوز دوستی نداری که بشه براش فرستاد.</p>}
        {friends.map((person) => (
          <button
            key={person.username}
            type="button"
            data-testid={`fal-send-to-${person.username}`}
            disabled={sending !== undefined}
            onClick={() => void send(person)}
            className="flex w-full items-center gap-3 rounded-[18px] bg-white px-3.5 py-2 text-start shadow-[0_3px_6px_rgba(20,17,43,0.06)] disabled:opacity-50"
          >
            <ChatFace parts={person.avatar} size={44} />
            <span className="flex-1 text-[15px] font-medium text-ink">{chatName(person)}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
