"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Services } from "../../lib/account/services";
import { FeedModel } from "../../lib/friends/feed";
import { useStore } from "../../lib/library/browser";
import { useServices } from "../account/useServices";
import { EmptyCard } from "../empty/EmptyState";
import { toast } from "../ui/Toast";
import { FeedCard } from "./FeedCard";
import { SuggestionCard } from "./SuggestionCard";
import { useEndOfList } from "./useEndOfList";

/** «تازه‌ها» on the home tab (Calm): the heading with «پیدا کردن دوست», then what friends and the people followed did, newest first; while there is none, a line and the people to follow. A guest sees a card that asks for an account (Friends/Feed/FeedSection.swift). */
export function FriendsFeedSection() {
  const services = useServices();
  const status = useStore(services?.session)?.status;
  if (!services) return null;
  return status === "in" ? <Feed services={services} /> : status === "guest" ? <GuestFeed services={services} /> : null;
}

const Heading = () => (
  <div className="flex items-center pt-1">
    <h2 className="flex-1 text-2xl leading-[1.3] text-ink">تازه‌ها</h2>
    <Link href="/people" data-testid="find-people" className="text-sm font-medium text-lapis">
      پیدا کردن دوست
    </Link>
  </div>
);

function GuestFeed({ services }: { services: Services }) {
  return (
    <section aria-label="تازه‌ها" data-testid="feed-guest" className="flex flex-col gap-2.5 pt-1">
      <Heading />
      <EmptyCard
        title="ببین بقیه چی می‌خونن"
        message="با یه حساب، آدم‌ها رو دنبال کن و بیت‌هایی که می‌پسندن رو همین‌جا ببین."
        action={{ label: "ورود یا ساخت حساب", onClick: () => services.account.require("follow", () => {}) }}
      />
    </section>
  );
}

function Feed({ services }: { services: Services }) {
  const model = useMemo(() => new FeedModel(services.session, services.api), [services]);
  const { entries, counts, loaded, failed } = useStore(model)!;
  const { entries: suggestions, pending } = useStore(model.suggestions)!;
  useStore(services.friends.blocked);
  const { blocked } = services.friends;
  const [now, setNow] = useState(() => new Date());
  const visible = blocked.visible(entries, (entry) => entry.item.user.username);
  // The list is lazy: the next page is asked for when the end comes into view. Someone at the end of what was loaded was blocked: no row at the end will come, so the end is still in view.
  const end = useEndOfList(visible.at(-1)?.id ?? "", () => void model.loadMore(blocked));

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      setNow(new Date());
      void model.refresh();
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [model]);

  async function follow(username: string, on: boolean) {
    const line = await model.suggestions.setFollowing(on, username);
    if (line) toast(line);
    else if (on) await model.refresh(); // what they did comes in now
  }

  return (
    <section aria-label="تازه‌ها" data-testid="friends-feed" className="flex flex-col gap-2.5 pt-1">
      <Heading />
      {model.followsNobody(blocked) && (
        <>
          <p data-testid="feed-follows-nobody" className="text-[13px] leading-[1.9] text-muted">
            هنوز کسی رو دنبال نمی‌کنی؛ اینا رو بقیه گذاشتن. هر کی رو دوست داشتی، دنبالش کن.
          </p>
          {suggestions.length > 0 && (
            <div data-testid="feed-suggestions" className="-mx-[18px] flex gap-2.5 overflow-x-auto px-[18px] py-1.5 [scrollbar-width:none]">
              {suggestions.map((entry) => (
                <SuggestionCard key={entry.person.username} entry={entry} busy={pending.has(entry.person.username)} follow={(on) => void follow(entry.person.username, on)} />
              ))}
            </div>
          )}
        </>
      )}
      {visible.length === 0 && failed && !loaded && <EmptyCard title="نرسید" message="تازه‌ها الان نیومد. یه بار دیگه امتحان کن." action={{ label: "دوباره", onClick: () => void model.refresh() }} />}
      {visible.length === 0 && loaded && suggestions.length === 0 && <EmptyCard title="اینجا جای تازه‌هاست" message="هر چی دوستات و آدم‌هایی که دنبال می‌کنی بگن و بپسندن، همین‌جا می‌آد." action={{ label: "پیدا کردن دوست", href: "/people" }} />}
      {visible.map((entry) => (
        <FeedCard key={entry.id} item={entry.item} counts={entry.item.key ? counts[entry.item.key] : undefined} now={now} />
      ))}
      <div ref={end} />
    </section>
  );
}
