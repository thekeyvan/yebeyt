import { ApiError, messageOf, type Api } from "../account/api";
import { followToast, isPrivateRefusal } from "./follow";
import { failedPhase } from "./failure";
import { Store } from "../reader/store";
import type { FriendsCenter } from "./center";
import { friendToast, requires, resultOf, type FriendAction } from "./friendship";
import { loaded, loading, nameOf, type ActivityItem, type ActivityKind, type Phase, type PublicProfile, type ReportRequest } from "./models";

/** One kind of what they show, a page at a time. `hidden`: they don't show it to me (403). */
export type Activity = { items: readonly ActivityItem[]; phase: "idle" | "loaded" | "hidden" | "failed"; nextCursor?: string };

const noActivity: Activity = { items: [], phase: "idle" };

/** The id of a line of someone's page. */
export const activityId = (item: ActivityItem): string => `${item.type}|${item.key ?? item.date ?? ""}|${item.at}`;

type State = { profile?: PublicProfile; phase: Phase | { kind: "notFound" }; isBusy: boolean; isFollowBusy: boolean; reactions: Activity; daily: Activity };

/** Why someone is reported: the three the server knows. */
export const reasons: readonly { id: ReportRequest["reason"]; title: string }[] = [
  { id: "spam", title: "اسپم" },
  { id: "abuse", title: "بی‌احترامی" },
  { id: "other", title: "یه چیز دیگه" },
];

/** The server takes 500 code points (not UTF-16 units) of the note. */
export const noteLimit = 500;

export const clipped = (note: string): string => [...note].slice(0, noteLimit).join("");

export const reportSent = "گزارشت رسید";

/** Another person's page (Friends/PersonModel.swift): their profile, the friendship with them, following, what they show (likes and reposts, daily puzzles), blocking and reporting. `notify` shows a short message (a failed request, «گزارشت رسید»). */
export class PersonModel extends Store<State> {
  constructor(
    readonly username: string,
    private readonly api: Pick<Api, "profile" | "friendAction" | "block" | "report" | "follow" | "activity">,
    private readonly notify: (text: string) => void = () => {},
    private readonly center?: Pick<FriendsCenter, "friendshipChanged" | "blockedPerson">,
  ) {
    super({ phase: loading, isBusy: false, isFollowBusy: false, reactions: noActivity, daily: noActivity });
  }

  get name(): string {
    const { profile } = this.snapshot();
    return profile ? nameOf(profile) : this.username;
  }

  get friendship(): PublicProfile["friendship"] {
    return this.snapshot().profile?.friendship ?? "none";
  }

  /** The poets of the couplets they liked or reposted, the most often first (two at most): the board's «حافظ و مولانا». */
  get favouritePoetSlugs(): string[] {
    const counts = new Map<string, number>();
    for (const item of this.snapshot().reactions.items) {
      const slug = item.key?.split("/")[1];
      if (slug) counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([slug]) => slug); // a sort is stable: ties keep the newest first
  }

  activity(kind: ActivityKind): Activity {
    return this.snapshot()[kind];
  }

  async load(): Promise<void> {
    const before = this.snapshot().profile?.friendship;
    try {
      const profile = await this.api.profile(this.username);
      this.update({ profile, phase: loaded });
      // Becoming friends (or ending it) may open what they show only to friends, or close it: ask again.
      if (before !== undefined && before !== profile.friendship) this.askHiddenActivityAgain();
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) this.update({ phase: { kind: "notFound" } });
      else if (!this.snapshot().profile) this.update({ phase: failedPhase(error) });
    }
  }

  /** «دنبال کن» / «دنبالش می‌کنی»: shown at once, and back, with a message, when the server refuses. A page that turned private meanwhile is read again (it becomes the lock card). */
  async setFollowing(on: boolean): Promise<void> {
    const { profile, isFollowBusy } = this.snapshot();
    if (!profile || profile.following === on || isFollowBusy) return;
    this.update({ isFollowBusy: true, profile: { ...profile, following: on } });
    try {
      await this.api.follow(this.username, on);
    } catch (error) {
      this.update({ profile: { ...this.snapshot().profile!, following: !on } });
      this.notify(followToast(error));
      if (isPrivateRefusal(error) || (error instanceof ApiError && error.status === 404)) await this.load();
    } finally {
      this.update({ isFollowBusy: false });
    }
  }

  /** The first page of one kind of activity (its tab opened); does nothing when it is there or they don't show it. */
  async loadActivity(kind: ActivityKind): Promise<void> {
    const { phase } = this.activity(kind);
    if (phase === "idle" || phase === "failed") await this.fetchActivity(kind, undefined);
  }

  /** The next page, when the list was scrolled to its end. */
  async loadMore(kind: ActivityKind): Promise<void> {
    const { nextCursor } = this.activity(kind);
    if (nextCursor !== undefined) await this.fetchActivity(kind, nextCursor);
  }

  private async fetchActivity(kind: ActivityKind, cursor: string | undefined): Promise<void> {
    let result = this.activity(kind);
    try {
      const page = await this.api.activity(this.username, kind, cursor);
      const known = new Set(result.items.map(activityId));
      result = { items: [...result.items, ...page.items.filter((item) => !known.has(activityId(item)))], phase: "loaded", nextCursor: page.nextCursor ?? undefined };
    } catch (error) {
      if (isPrivateRefusal(error)) result = { items: [], phase: "hidden" };
      else if (cursor === undefined) result = { ...result, phase: "failed" };
    }
    this.update({ [kind]: result });
  }

  private askHiddenActivityAgain(): void {
    const { reactions, daily } = this.snapshot();
    this.update({ reactions: reactions.phase === "hidden" ? noActivity : reactions, daily: daily.phase === "hidden" ? noActivity : daily });
  }

  /** Does `action` to the friendship: the page shows the new state at once and goes back, with a message, when the server refuses. An action that doesn't fit the state does nothing. */
  async perform(action: FriendAction): Promise<void> {
    const { profile, isBusy } = this.snapshot();
    if (!profile || profile.friendship !== requires(action) || isBusy) return;
    this.update({ isBusy: true, profile: { ...profile, friendship: resultOf(action) } });
    try {
      const state = await this.api.friendAction(action, this.username);
      this.update({ profile: { ...this.snapshot().profile!, friendship: state } });
      this.center?.friendshipChanged(this.username, action, state);
      this.askHiddenActivityAgain();
      await this.load(); // the friends count, the league and «پیام بده» follow the friendship
    } catch (error) {
      this.update({ profile: { ...this.snapshot().profile!, friendship: requires(action) } });
      this.notify(friendToast(error));
    } finally {
      this.update({ isBusy: false });
    }
  }

  /** «بلاک کن». Returns whether it went through (the page then closes). */
  async block(): Promise<boolean> {
    try {
      await this.api.block(this.username);
      this.center?.blockedPerson(this.username);
      return true;
    } catch (error) {
      this.notify(messageOf(error));
      return false;
    }
  }

  /** Sends the report. Returns whether it went through (the sheet then closes and the message thanks). */
  async report(reason: ReportRequest["reason"], note: string): Promise<boolean> {
    const text = note.trim();
    try {
      await this.api.report({ username: this.username, reason, ...(text === "" ? {} : { note: clipped(text) }) });
      this.notify(reportSent);
      return true;
    } catch (error) {
      this.notify(messageOf(error));
      return false;
    }
  }

  private update(change: Partial<State>): void {
    this.set({ ...this.snapshot(), ...change });
  }
}
