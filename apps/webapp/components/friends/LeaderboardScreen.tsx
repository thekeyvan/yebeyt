"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Services } from "../../lib/account/services";
import { boardTabs, LeaderboardModel, type BoardTab } from "../../lib/friends/leaderboard";
import { friendsItems, globalItems, hasNoFriends, leagueItems } from "../../lib/friends/leaderboardLayout";
import { useStore } from "../../lib/library/browser";
import { useAccount } from "../account/AccountProvider";
import { GuestCard, useDeclined } from "../account/GuestCard";
import { accountFeatures } from "../../lib/account/features";
import { BackButton } from "../library/chrome";
import { WithServices } from "../me/WithServices";
import { BoardArt, FriendsArt, initialOf } from "../empty/art";
import { EmptyState } from "../empty/EmptyState";
import { Screen } from "../shell/Screen";
import { SegmentPage } from "../ui/SegmentPage";
import { Segmented } from "../ui/Segmented";
import { BoardCard } from "./BoardCard";
import { Busy, Note } from "./chrome";
import { LeagueCard } from "./LeagueCard";
import { LoadFailed, offlineLine } from "../empty/OfflineState";

const order = boardTabs.map((tab) => tab.value);
const link = "text-center text-sm font-bold text-lapis";

/** رده‌بندی (LeaderboardS): three tabs, the league's name and the days left, and plain rows with medals for 1–3, my own row tinted, and the green band after the five who move up (Friends/Leaderboard/LeaderboardScreen.swift). `tab` is the one it starts on. */
export function LeaderboardScreen({ tab }: { tab: BoardTab }) {
  return <WithServices>{(services) => <Leaderboard services={services} first={tab} />}</WithServices>;
}

function Leaderboard({ services, first }: { services: Services; first: BoardTab }) {
  const account = useAccount();
  const model = useMemo(() => new LeaderboardModel(services.api, first), [services, first]);
  const state = useStore(model)!;
  const { status } = useStore(services.session)!;
  const declined = useDeclined(services);
  const [now] = useState(() => new Date());

  // The boards are the account's: a guest gets the gate, and the tab loads after the sign-in.
  useEffect(() => {
    account.require("leaderboard", () => void model.load());
  }, [model, state.tab, status === "in"]);

  return (
    <Screen
      header={
        <div className="flex items-center gap-3">
          <BackButton fallback="/games" />
          <h1 className="flex-1 text-[32px] leading-[1.3] text-ink">رده‌بندی</h1>
        </div>
      }
    >
      <div className="flex flex-col gap-3.5 pt-1.5">
        {declined ? (
          <GuestCard services={services} title={`برای ${accountFeatures.leaderboard} یه حساب لازمه`} message="با اپل یا گوگل، چند ثانیه طول می‌کشه. هر چی تا الان جمع کردی، می‌مونه." />
        ) : (
          <>
            <div className="shadow-[0_2px_4px_rgba(20,17,43,0.12)] rounded-pill">
              <Segmented value={state.tab} onValueChange={(next) => model.setTab(next)} options={boardTabs} label="رده‌بندی" look="pill" stretch />
            </div>
            <SegmentPage value={state.tab} order={order}>
              <div className="flex flex-col gap-3.5">
                <Board services={services} model={model} state={state} now={now} />
              </div>
            </SegmentPage>
          </>
        )}
      </div>
    </Screen>
  );
}

type BoardProps = { services: Services; model: LeaderboardModel; state: ReturnType<LeaderboardModel["snapshot"]>; now: Date };

function Board({ services, model, state, now }: BoardProps) {
  const phase = model.phaseOf(state.tab);
  const me = useStore(services.session)?.user;
  const inGlobal = (useStore(services.privacy) ?? services.privacy.settings).inGlobalLeaderboard;
  if (phase.kind === "loading") return <Busy />;
  if (phase.kind === "failed") return <div data-testid="board-failed"><LoadFailed phase={phase} offlineMessage={offlineLine("رده‌بندی", "نمیاد")} retry={() => void model.load(true)} /></div>;

  if (state.tab === "league") {
    // The league and its rows, or (nobody has points yet, me included) «هنوز توی لیگ نیستی» (board `EmptyBoardNoPoints`).
    if (state.league && state.league.rows.length > 0) {
      return (
        <>
          <LeagueCard tier={state.league.tier} endsAt={state.league.endsAt} now={now} />
          <BoardCard items={leagueItems(state.league)} />
        </>
      );
    }
    return (
      <div data-testid="league-none">
        <EmptyState
          className="pt-6"
          picture={<BoardArt />}
          title="هنوز توی لیگ نیستی"
          message="یه دور بازی کن تا امتیاز بگیری و وارد لیگ این هفته بشی. هر شنبه از نو شروع می‌شه."
          action={{ label: "بزن بریم", href: "/games/jigsaw" }}
        />
      </div>
    );
  }
  if (state.tab === "friends" && state.friends) {
    // The friends' board, or (nobody but me) «رده‌بندی دوستات خالیه» (board `EmptyBoardNoFriends`).
    return hasNoFriends(state.friends) ? (
      <div data-testid="friends-empty">
        <EmptyState
          className="pt-6"
          picture={<FriendsArt initial={initialOf(me?.displayName ?? me?.username)} />}
          title="رده‌بندی دوستات خالیه"
          message="دوست که اضافه کنی، اینجا هر هفته با هم مسابقه می‌دید."
          action={{ label: "پیدا کردن دوست", href: "/people" }}
          link={{ label: "دعوت با لینک", href: "/me/invite" }}
        />
      </div>
    ) : (
      <BoardCard items={friendsItems(state.friends)} />
    );
  }
  if (state.tab === "global" && state.global) {
    const items = globalItems(state.global, inGlobal);
    return (
      <>
        {inGlobal && items.length === 0 ? (
          <div data-testid="global-empty">
            <EmptyState className="pt-6" picture={<BoardArt week />} title="هفته‌ی تازه شروع شد" message="هنوز کسی امتیاز نگرفته. اولین نفر باش!" action={{ label: "بزن بریم", href: "/games/jigsaw" }} />
          </div>
        ) : (
          <BoardCard items={items} reachedEnd={inGlobal && model.hasMoreGlobal ? () => void model.loadMoreGlobal() : undefined} />
        )}
        {!inGlobal && (
          <>
            <Note testId="global-hidden" top="pt-5">اسمت توی رده‌بندی همه نیست</Note>
            <Link href="/me/privacy" data-testid="open-privacy" className={link}>
              حریم خصوصی
            </Link>
          </>
        )}
      </>
    );
  }
  return null;
}
