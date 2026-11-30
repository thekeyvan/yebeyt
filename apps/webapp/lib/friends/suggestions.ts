import { ApiError, type Api } from "../account/api";
import type { SessionLike } from "../account/session";
import { Store } from "../reader/store";
import { followToast } from "./follow";
import type { PersonSuggestion } from "./models";

export type SuggestionEntry = { person: PersonSuggestion; following: boolean };

type State = { entries: readonly SuggestionEntry[]; pending: ReadonlySet<string>; loaded: boolean };

/**
 * «شاید بخوای دنبالشون کنی»: up to ten public people to follow (`GET /v1/people/suggestions`), on the people screen and in the feed when nothing else is there yet.
 * A follow shows at once and goes back when the server refuses (Friends/SuggestionsModel.swift).
 */
export class SuggestionsModel extends Store<State> {
  constructor(
    private readonly session: Pick<SessionLike, "isSignedIn">,
    private readonly api: Pick<Api, "suggestions" | "follow">,
  ) {
    super({ entries: [], pending: new Set(), loaded: false });
  }

  /** Reads the suggestions again. A failure keeps what is shown; the people already followed here stay marked. */
  async load(): Promise<void> {
    if (!this.session.isSignedIn) return;
    let found: PersonSuggestion[];
    try {
      found = await this.api.suggestions();
    } catch {
      return;
    }
    const followed = new Set(this.snapshot().entries.filter((entry) => entry.following).map((entry) => entry.person.username));
    this.set({ ...this.snapshot(), entries: found.map((person) => ({ person, following: followed.has(person.username) })), loaded: true });
  }

  /** Follows or stops following `username`. Returns the line to show when it failed. */
  async setFollowing(on: boolean, username: string): Promise<string | undefined> {
    const { pending, entries } = this.snapshot();
    const entry = entries.find((one) => one.person.username === username);
    if (!entry || pending.has(username) || entry.following === on) return undefined;
    this.mark(username, { following: on }, true);
    try {
      await this.api.follow(username, on);
      return undefined;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) this.remove(username);
      else this.mark(username, { following: !on }, false);
      return followToast(error);
    } finally {
      this.release(username);
    }
  }

  private mark(username: string, change: { following: boolean }, busy: boolean): void {
    const state = this.snapshot();
    this.set({
      ...state,
      entries: state.entries.map((entry) => (entry.person.username === username ? { ...entry, ...change } : entry)),
      pending: busy ? new Set(state.pending).add(username) : state.pending,
    });
  }

  private remove(username: string): void {
    const state = this.snapshot();
    this.set({ ...state, entries: state.entries.filter((entry) => entry.person.username !== username) });
  }

  private release(username: string): void {
    const pending = new Set(this.snapshot().pending);
    pending.delete(username);
    this.set({ ...this.snapshot(), pending });
  }
}
