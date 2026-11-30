"use client";

import { useEffect, useMemo } from "react";
import type { Services } from "../../lib/account/services";
import { FriendsListModel } from "../../lib/friends/friendsList";
import { useStore } from "../../lib/library/browser";
import { useAccount } from "../account/AccountProvider";
import { GuestCard, useDeclined } from "../account/GuestCard";
import { ScreenHeader } from "../library/chrome";
import { WithServices } from "../me/WithServices";
import { Screen } from "../shell/Screen";
import { Busy } from "./chrome";
import { EmptyState } from "../empty/EmptyState";
import { FriendsArt, initialOf } from "../empty/art";
import { PeopleCard, PersonRow } from "./PersonRow";
import { useEndOfList } from "./useEndOfList";
import { LoadFailed, offlineLine } from "../empty/OfflineState";

/** «دوستا»: my friends, with the same rows as the search (Friends/FriendsScreen.swift). */
export function FriendsScreen() {
  return <WithServices>{(services) => <Friends services={services} />}</WithServices>;
}

function Friends({ services }: { services: Services }) {
  const account = useAccount();
  const model = useMemo(() => new FriendsListModel(services.api), [services]);
  const { people, phase } = useStore(model)!;
  const { status } = useStore(services.session)!;
  const declined = useDeclined(services);
  const { friendsRevision } = useStore(services.friends)!;
  useStore(services.friends.blocked);
  const { blocked } = services.friends;
  const visible = blocked.visible(people, (one) => one.username);
  const last = visible.at(-1)?.username;
  const endRef = useEndOfList(last, () => void model.loadMore(blocked));

  // My friends are the account's: a guest gets the gate, and the list loads after the sign-in.
  useEffect(() => {
    account.require("messages", () => void model.load());
  }, [model, status === "in"]);
  useEffect(() => void model.reload(), [model, friendsRevision]);

  return (
    <Screen header={<ScreenHeader title="دوستا" fallback="/me" />}>
      <div className="flex flex-col gap-3.5 pt-1.5">
        {declined ? (
          <GuestCard services={services} />
        ) : phase.kind === "loading" ? (
          <Busy />
        ) : phase.kind === "failed" ? (
          <LoadFailed phase={phase} offlineMessage={offlineLine("دوستات")} retry={() => void model.load()} />
        ) : visible.length === 0 ? (
          <div data-testid="no-friends">
            <EmptyState
              className="pt-6"
              picture={<FriendsArt initial={initialOf(services.session.user?.displayName ?? services.session.user?.username)} />}
              title="هنوز دوستی نداری"
              message="با دوستات مشاعره کن، دیوان مشترک بساز و توی رده‌بندی با هم مسابقه بدید."
              action={{ label: "پیدا کردن دوست", href: "/people" }}
              link={{ label: "دعوت با لینک", href: "/me/invite" }}
            />
          </div>
        ) : (
          <PeopleCard>
            {visible.map((person) => (
              <PersonRow key={person.username} person={person} />
            ))}
            <div ref={endRef} />
          </PeopleCard>
        )}
      </div>
    </Screen>
  );
}
