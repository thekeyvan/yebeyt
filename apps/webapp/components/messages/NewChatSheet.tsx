"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Services } from "../../lib/account/services";
import { feedbackPrivate } from "../../lib/feedbackPrivate";
import { FriendsListModel, matchingFriends } from "../../lib/friends/friendsList";
import { nameOf, type FoundPerson } from "../../lib/friends/models";
import { useStore } from "../../lib/library/browser";
import { Busy, Note } from "../friends/chrome";
import { FacePerson } from "../friends/FacePerson";
import { SearchBox } from "../library/chrome";
import { NothingFound } from "../library/rows";
import { Sheet } from "../ui/Sheet";
import { toast } from "../ui/Toast";

/**
 * «پیام تازه»: my friends (the server closes a chat to anyone else), all of them listed before anything is typed and filtered here as the person types; a tap opens
 * the chat with them (Messages/NewChatSheet.swift).
 */
export function NewChatSheet({ services, open, onClose }: { services: Services; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const model = useMemo(() => new FriendsListModel(services.api), [services]);
  const { people, phase } = useStore(model)!;
  useStore(services.friends.blocked);
  const { blocked } = services.friends;
  const [text, setText] = useState("");
  const friends = blocked.visible(people, (one) => one.username);
  const shown = matchingFriends(friends, text);

  useEffect(() => {
    if (open) void model.loadAll(blocked);
  }, [model, blocked, open]);

  async function pick({ username }: FoundPerson) {
    const opened = await services.messages.openChat(username);
    if ("error" in opened) return toast(opened.error);
    onClose();
    router.push(`/messages/${username}`);
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} title="پیام تازه">
      <div className="flex min-h-[40dvh] w-full flex-col gap-3">
        <div {...feedbackPrivate}>
          <SearchBox round autoFocus value={text} onChange={setText} placeholder="دوست‌هات…" />
        </div>
        {phase.kind === "failed" ? (
          <Note>{phase.message}</Note>
        ) : phase.kind === "loading" ? (
          <Busy />
        ) : friends.length === 0 ? (
          <Note testId="new-chat-no-friends">هنوز دوستی نداری؛ اول دوستی بخواه، بعد می‌تونی بهش پیام بدی.</Note>
        ) : shown.length === 0 ? (
          <NothingFound />
        ) : (
          shown.map((person) => (
            <button key={person.username} type="button" data-testid={`new-chat-${person.username}`} onClick={() => void pick(person)} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-2 text-start shadow-[0_2px_5px_rgba(20,17,43,0.06)]">
              <FacePerson parts={person.avatar} size={44} />
              <span className="flex min-w-0 flex-col items-start">
                <span className="max-w-full truncate text-[15px] font-bold text-ink">{nameOf(person)}</span>
                <span dir="ltr" className="max-w-full truncate text-xs text-muted">
                  @{person.username}
                </span>
              </span>
            </button>
          ))
        )}
      </div>
    </Sheet>
  );
}
