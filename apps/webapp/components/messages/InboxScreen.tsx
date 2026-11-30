"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Services } from "../../lib/account/services";
import { feedbackPrivate } from "../../lib/feedbackPrivate";
import { useStore } from "../../lib/library/browser";
import { useAccount } from "../account/AccountProvider";
import { useServices } from "../account/useServices";
import { Busy, Note } from "../friends/chrome";
import { GuestCard } from "../account/GuestCard";
import { EmptyState } from "../empty/EmptyState";
import { InboxArt, icons } from "../empty/art";
import { PencilIcon } from "../me/icons";
import { RequestsRow } from "../friends/RequestsRow";
import { RoundButton, SearchBox } from "../library/chrome";
import { lobbyURL } from "../../lib/play/routes";
import { GamesIcon } from "../ui/icons";
import { useEndOfList } from "../friends/useEndOfList";
import { InboxRow } from "./InboxRow";
import { NewChatSheet } from "./NewChatSheet";
import { LoadFailed } from "../empty/OfflineState";

/** پیام‌ها: the chats, newest first, with a search over them (Messages/InboxScreen.swift). A guest sees `GuestCard` in the tab (board `EmptyInboxGuest`) instead of a gate. */
export function InboxScreen() {
  const services = useServices();
  return services ? <Inbox services={services} /> : null;
}

function Inbox({ services }: { services: Services }) {
  const { messages } = services;
  const { inbox } = messages;
  const account = useAccount();
  const router = useRouter();
  const { rows, phase, query } = useStore(inbox)!;
  const status = useStore(services.session)?.status;
  const signedIn = status === "in";
  const pathname = usePathname();
  const [composing, setComposing] = useState(false);
  const shown = inbox.visibleRows;
  const end = useEndOfList(shown.at(-1)?.id, () => void inbox.loadMore());

  useEffect(() => {
    inbox.isVisible = true;
    return () => {
      inbox.isVisible = false;
    };
  }, [inbox]);
  // The list is the account's: it loads after the sign-in (an account without a username is asked for one first). A guest has no gate here, the tab says why.
  useEffect(() => {
    if (signedIn) account.require("messages", () => void inbox.load());
  }, [signedIn]);
  const guest = status === "guest";
  const noChats = signedIn && phase.kind === "loaded" && rows.length === 0;

  const now = new Date();
  return (
    <>
      <header className="dotted-paper sticky top-0 z-20 flex flex-col gap-4 px-[18px] pt-[calc(env(safe-area-inset-top)+6px)] pb-2">
        <div className="flex items-center gap-3">
          <h1 className="flex-1 pt-1 text-[30px] text-ink">پیام‌ها</h1>
          {!guest && (
            <>
              <RoundButton label="بازی با دوست" onClick={() => account.require("games", () => router.push(lobbyURL()))}>
                <GamesIcon size={20} lineWidth={2.2} />
              </RoundButton>
              <button
                type="button"
                aria-label="پیام تازه"
                data-testid="inbox-compose"
                onClick={() => account.require("messages", () => setComposing(true))}
                className="grid size-11 place-items-center rounded-full border-[3px] border-white bg-lapis text-white shadow-[0_2px_8px_rgba(20,17,43,0.22)]"
              >
                <PencilIcon size={20} lineWidth={2.4} />
              </button>
            </>
          )}
        </div>
        {!guest && !noChats && (
          <div {...feedbackPrivate}>
            <SearchBox round value={query} onChange={(value) => inbox.setQuery(value)} placeholder="جستجو بین دوستات" />
          </div>
        )}
      </header>
      <div className="flex flex-col gap-4 px-[18px] pt-2 pb-[calc(88px+env(safe-area-inset-bottom)+16px)] lg:pb-8">
        {!guest && <RequestsRow />}
        {guest ? (
          <GuestCard services={services} />
        ) : !signedIn ? null : phase.kind === "loading" ? (
          <Busy />
        ) : phase.kind === "failed" ? (
          <LoadFailed phase={phase} offlineMessage="پیام‌ها بدون اینترنت نمیان. وصل که بشی، خودش دوباره می‌گیره." retry={() => void inbox.load()} />
        ) : rows.length === 0 ? (
          <div data-testid="no-chats">
            <EmptyState
              className="pt-6"
              picture={<InboxArt />}
              title="هنوز گفتگویی نداری"
              message="پیام‌ها با دوستاته. دوستات رو از مخاطبات پیدا کن، یا با لینک دعوتشون کن؛ بعد یه بیت براشون بفرست."
              action={{ label: "دوستاتو پیدا کن", icon: icons.search, href: "/people" }}
              link={{ label: "دعوت با لینک", href: "/me/invite" }}
            />
          </div>
        ) : shown.length === 0 ? (
          <Note>کسی با این اسم پیدا نشد.</Note>
        ) : (
          <div data-testid="inbox-list" className="rounded-3xl bg-white px-4 py-1 shadow-[0_3px_6px_rgba(20,17,43,0.08)]">
            {shown.map((row, index) => (
              <InboxRow key={row.id} row={row} last={index === shown.length - 1} now={now} active={pathname === `/messages/${row.other.username}`} open={() => messages.chat({ id: row.id, other: row.other })} />
            ))}
            <div ref={end} />
          </div>
        )}
      </div>
      <NewChatSheet services={services} open={composing} onClose={() => setComposing(false)} />
    </>
  );
}
