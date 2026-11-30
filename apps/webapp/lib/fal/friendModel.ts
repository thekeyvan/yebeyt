import type { Api } from "../account/api";
import { contains, normalize } from "../library/normalize";
import { Store } from "../reader/store";
import type { PersonShort } from "../friends/models";

type State = { people: readonly PersonShort[]; phase: "loading" | "loaded" | "failed"; query: string; selected: string | undefined };

/** The friends `FalFriend` offers: the ones who can play («یه بیت» can't), found by what is typed, one of them chosen (Fal/FalFriendModel.swift). */
export class FalFriendModel extends Store<State> {
  private nextCursor: string | null = null;
  private loadingMore = false;

  constructor(private readonly api: Pick<Api, "friends">) {
    super({ people: [], phase: "loading", query: "", selected: undefined });
  }

  /** The friends whose name or username holds what was typed (all of them when nothing is typed). */
  get visible(): readonly PersonShort[] {
    const { people, query } = this.snapshot();
    if (normalize(query) === "") return people;
    return people.filter((person) => contains(person.displayName?.trim() || person.username, query) || contains(person.username, query));
  }

  /** The friend «دعوت کن» goes to, undefined until one is chosen. */
  get chosen(): PersonShort | undefined {
    const { people, selected } = this.snapshot();
    return people.find((person) => person.username === selected);
  }

  async load(): Promise<void> {
    this.set({ people: [], phase: "loading", query: this.snapshot().query, selected: undefined });
    this.nextCursor = null;
    await this.fetch();
  }

  async loadMore(): Promise<void> {
    if (this.nextCursor === null || this.loadingMore) return;
    this.loadingMore = true;
    try {
      await this.fetch(this.nextCursor);
    } finally {
      this.loadingMore = false;
    }
  }

  setQuery(query: string): void {
    this.set({ ...this.snapshot(), query });
  }

  /** A tap on a row chooses the friend; a second tap lets go. */
  toggle(username: string): void {
    const state = this.snapshot();
    this.set({ ...state, selected: state.selected === username ? undefined : username });
  }

  private async fetch(cursor?: string): Promise<void> {
    try {
      const page = await this.api.friends(cursor);
      const state = this.snapshot();
      const fresh = page.items.filter((person) => person.canPlay !== false && !state.people.some((known) => known.username === person.username));
      this.nextCursor = page.nextCursor;
      this.set({ ...state, people: [...state.people, ...fresh], phase: "loaded" });
    } catch {
      if (cursor === undefined) this.set({ ...this.snapshot(), phase: "failed" }); // a later page that did not come is asked for again at the end of the list
    }
  }
}
