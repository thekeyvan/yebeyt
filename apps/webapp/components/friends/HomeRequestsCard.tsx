"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { Services } from "../../lib/account/services";
import { friendCopy, titleOf } from "../../lib/friends/friendship";
import { nameOf } from "../../lib/friends/models";
import { feedbackPrivate } from "../../lib/feedbackPrivate";
import { useStore } from "../../lib/library/browser";
import { useServices } from "../account/useServices";
import { toast } from "../ui/Toast";
import { FacePerson } from "./FacePerson";
import { FriendButton } from "./FriendControl";
import { PeopleCard } from "./PersonRow";
import { useFriendAsk } from "./useFriendAsk";

/** How many requests the card shows; the rest are behind «همه‌ی درخواست‌ها». */
const shown = 2;

/**
 * On the home, for a signed-in person with requests waiting: «<name> می‌خواد دوستت باشه» with «قبول» and «رد» for the first two, and «همه‌ی درخواست‌ها» when there
 * are more (Friends/HomeRequestsCard.swift). Nothing shows when nobody asked.
 */
export function HomeRequestsCard() {
  const services = useServices();
  const status = useStore(services?.session)?.status;
  return services && status === "in" ? <Card services={services} /> : null;
}

function Card({ services }: { services: Services }) {
  const { requests } = services.friends;
  const { incoming, pending } = useStore(requests)!;
  const { ask, sheet } = useFriendAsk(async (action, username) => {
    const line = await requests.perform(action, username);
    if (line) toast(line);
  });

  useEffect(() => {
    const load = () => {
      if (document.visibilityState === "visible") void requests.load();
    };
    load();
    document.addEventListener("visibilitychange", load);
    return () => document.removeEventListener("visibilitychange", load);
  }, [requests]);

  if (incoming.length === 0) return null;
  return (
    <section aria-label={friendCopy.requestsTitle} data-testid="home-requests" {...feedbackPrivate}>
      <PeopleCard>
        {incoming.slice(0, shown).map((request) => (
          <div key={request.username} className="flex flex-col gap-2.5 px-4 py-2">
            <Link href={`/u/${request.username}`} data-testid={`home-request-${request.username}`} className="flex items-center gap-3">
              <FacePerson parts={request.avatar} size={44} />
              <span className="min-w-0 flex-1 text-[15px] font-bold text-ink">{nameOf(request)} می‌خواد دوستت باشه</span>
            </Link>
            <div className="flex gap-2">
              {(["accept", "reject"] as const).map((action) => (
                <FriendButton key={action} title={titleOf(action)} quiet={action === "reject"} busy={pending.has(request.username)} onPress={() => ask(action, request.username)} testId={`home-${action}-${request.username}`} />
              ))}
            </div>
          </div>
        ))}
        {incoming.length > shown && (
          <Link href="/messages/requests" data-testid="home-requests-all" className="flex min-h-11 items-center justify-center text-[13px] font-bold text-lapis">
            همه‌ی درخواست‌ها
          </Link>
        )}
      </PeopleCard>
      {sheet}
    </section>
  );
}
