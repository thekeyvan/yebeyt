"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../../lib/library/browser";
import { handle } from "../../lib/persian";
import type { Services } from "../../lib/account/services";
import { PeopleSearchModel, normalized } from "../../lib/friends/search";
import { SuggestionsModel } from "../../lib/friends/suggestions";
import { toast } from "../ui/Toast";
import { useAccount } from "../account/AccountProvider";
import { ScreenHeader, SearchBox } from "../library/chrome";
import { EmptyState } from "../empty/EmptyState";
import { FriendsArt, icons } from "../empty/art";
import { Screen } from "../shell/Screen";
import { WithServices } from "../me/WithServices";
import { Busy } from "./chrome";
import { PeopleStart } from "./PeopleStart";
import { PeopleCard, PersonRow } from "./PersonRow";
import { useFriendAsk } from "./useFriendAsk";
import { LoadFailed, offlineLine } from "../empty/OfflineState";

/** «پیدا کردن دوست»: a field for a username and the people found, each with the button of its friendship; while the field is empty, the people to follow and the invite link (`PeopleStart`) (Friends/PeopleScreen.swift). `initial` is what the field starts with (`?q=`). */
export function PeopleScreen({ initial }: { initial: string }) {
  return <WithServices>{(services) => <People services={services} initial={initial} />}</WithServices>;
}

function People({ services, initial }: { services: Services; initial: string }) {
  const account = useAccount();
  const model = useMemo(() => new PeopleSearchModel(services.api, services.friends), [services]);
  const { people, pending, phase } = useStore(model)!;
  const suggestions = useMemo(() => new SuggestionsModel(services.session, services.api), [services]);
  const { entries: suggested, pending: following } = useStore(suggestions)!;
  const signedIn = useStore(services.session)?.status === "in";
  useStore(services.friends.blocked);
  const [text, setText] = useState(initial);
  const visible = services.friends.blocked.visible(people, (one) => one.username);
  const { ask, sheet } = useFriendAsk(async (action, username) => {
    const line = await model.perform(action, username);
    if (line) toast(line);
  });

  // The search is a use of the account: a guest gets the gate, and the search goes ahead after the sign-in (with the text as it is then). Typing before the
  // sign-in is known keeps only the first waiting action, which is why it asks for the text when it runs.
  const latest = useRef(initial);
  const search = (value: string) => {
    latest.current = value;
    account.require("messages", () => model.queryChanged(latest.current));
  };
  useEffect(() => {
    if (initial) search(initial);
    // Only the first opening starts with text.
  }, []);
  // The people to follow come once there is an account (a guest signs in from the gate and they follow).
  useEffect(() => void suggestions.load(), [suggestions, signedIn]);
  async function follow(username: string, on: boolean) {
    const line = await suggestions.setFollowing(on, username);
    if (line) toast(line);
  }

  return (
    <Screen header={<ScreenHeader title="پیدا کردن دوست" fallback="/" />}>
      <div className="flex flex-col gap-3.5 pt-1.5">
        <SearchBox
          round
          autoFocus
          value={text}
          onChange={(value) => {
            setText(value);
            search(value);
          }}
          placeholder="نام کاربری…"
        />
        {normalized(text) === "" ? (
          <PeopleStart entries={suggested} pending={following} follow={(username, on) => void follow(username, on)} />
        ) : phase.kind === "failed" ? (
          <LoadFailed phase={phase} offlineMessage={offlineLine("جستجوی دوست", "نمی‌شه")} retry={() => search(latest.current)} />
        ) : phase.kind === "loading" && visible.length === 0 ? (
          <Busy />
        ) : phase.kind === "loaded" && visible.length === 0 ? (
          // Board `EmptyPeopleNone`: nobody has that name, so the way on is to send them the link. It repeats what was typed.
          <EmptyState typed className="pt-6" picture={<FriendsArt />} title={`کسی با ${handle(normalized(text))} نیست`} message="نام کاربری رو دقیق بنویس. اگه هنوز نیومده، براش لینک دعوت بفرست." action={{ label: "لینک دعوت رو بفرست", icon: icons.link, href: "/me/invite" }} />
        ) : (
          visible.length > 0 && (
            <PeopleCard>
              {visible.map((person) => (
                <PersonRow key={person.username} person={person} busy={pending.has(person.username)} act={(action) => ask(action, person.username)} />
              ))}
            </PeopleCard>
          )
        )}
      </div>
      {sheet}
    </Screen>
  );
}
