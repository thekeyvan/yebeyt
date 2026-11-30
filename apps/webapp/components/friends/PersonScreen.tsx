"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import type { Services } from "../../lib/account/services";
import { isUsername } from "../../lib/api/proxy";
import { nameOf } from "../../lib/friends/models";
import { PersonModel } from "../../lib/friends/person";
import { useStore } from "../../lib/library/browser";
import { canGoBack } from "../../lib/nav";
import { BackButton } from "../library/chrome";
import { WithServices } from "../me/WithServices";
import { Screen } from "../shell/Screen";
import { toast } from "../ui/Toast";
import { Busy } from "./chrome";
import { useAccount } from "../account/AccountProvider";
import { EmptyState } from "../empty/EmptyState";
import { PrivatePageArt } from "../empty/art";
import { PersonCard } from "./PersonCard";
import { PersonTabs } from "./PersonActivity";
import { PersonMenu } from "./PersonMenu";
import { useFriendAsk } from "./useFriendAsk";
import { NotFoundState } from "../empty/NotFoundState";
import { LoadFailed, offlineLine } from "../empty/OfflineState";

/** A page that is private to me: «این صفحه خصوصیه», and the way in is the friend request above (board `PersonPrivate`). */
function Lock({ name }: { name: string }) {
  return (
    <div data-testid="person-lock">
      <EmptyState className="pt-2" picture={<PrivatePageArt />} title="این صفحه خصوصیه" message={`${name} صفحه‌ش رو فقط به دوستاش نشون می‌ده. درخواست دوستی بفرست؛ اگه قبول کنه، بیت‌ها و معماهاش رو می‌بینی.`} />
    </div>
  );
}

/**
 * Another person's page (boards `PersonPublic` and `PersonPrivate`, Friends/PersonScreen.swift): a card with face, name, @username, «<n> دوست», the league and favourite
 * poets, «دنبال کن» and the button of the friendship («دوستی بخواه», «درخواست فرستادی», «قبول» with «رد», or the chip «دوستین»), then the tabs پسندیده‌ها · معماها · نشان‌ها;
 * for a private page only the lock card. A ⋯ menu has «حذف از دوستا» (for a friend), «بلاک» and «گزارش». «پیام بده» (when the server says messages are allowed) opens the chat.
 */
export function PersonScreen({ username }: { username: string }) {
  return <WithServices>{(services) => <Person services={services} username={username} />}</WithServices>;
}

function Person({ services, username }: { services: Services; username: string }) {
  const router = useRouter();
  const model = useMemo(() => new PersonModel(username, services.api, toast, services.friends), [services, username]);
  const { profile, phase, isBusy, isFollowBusy } = useStore(model)!;
  const favouritePoets = model.favouritePoetSlugs;
  const account = useAccount();
  const { status } = useStore(services.session)!;
  const { friendsRevision } = useStore(services.friends)!;
  const signedIn = status === "in";
  // What is not a username is nobody, and the address is never drawn: the page says so, as it does for a name the server does not know.
  const missing = !isUsername(username) || phase.kind === "notFound";
  // A guest has no page to read yet: the face of nobody and a button that asks for the account.
  useEffect(() => {
    if (signedIn && !missing) void model.load();
  }, [model, signedIn, friendsRevision]);

  const name = profile ? nameOf(profile) : username;
  const { ask, sheet } = useFriendAsk(async (action) => {
    if (!model.snapshot().profile) await model.load(); // after the sign-in of a guest
    await model.perform(action);
  });
  /** «پیام بده»: finds or makes the chat, then shows it; a chat that cannot be opened says why. */
  async function openChat() {
    const opened = await services.messages.openChat(username);
    if ("error" in opened) toast(opened.error);
    else router.push(`/messages/${username}`);
  }
  const leave = () => (canGoBack() ? router.back() : router.push("/"));

  return (
    <Screen
      header={
        <div className="flex items-center justify-between">
          <BackButton fallback="/" />
          {!missing && <PersonMenu model={model} name={name} isFriend={profile?.friendship === "friends"} unfriend={() => model.perform("unfriend")} blocked={leave} />}
        </div>
      }
    >
      {missing ? (
        <NotFoundState back="/people" title="این آدم پیدا نشد" titleTestId="person-not-found" />
      ) : phase.kind === "failed" ? (
        <LoadFailed phase={phase} offlineMessage={offlineLine("این صفحه", "باز نمی‌شه")} retry={() => void model.load()} />
      ) : phase.kind === "loading" && status !== "guest" ? (
        <Busy />
      ) : (
        <div className="flex flex-col gap-[18px] pt-1.5">
          <PersonCard
            profile={profile}
            username={username}
            name={name}
            favouritePoets={favouritePoets}
            isBusy={isBusy}
            isFollowBusy={isFollowBusy}
            onFollow={() => account.require("follow", () => void model.setFollowing(!profile?.following))}
            onFriend={(action) => ask(action, username)}
            onMessage={() => void openChat()}
          />
          {profile && (profile.canSeeActivity ? <PersonTabs model={model} profile={profile} name={name} /> : <Lock name={name} />)}
        </div>
      )}
      {sheet}
    </Screen>
  );
}
