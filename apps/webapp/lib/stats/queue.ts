import type { GAME_KINDS, STATS_EVENTS } from "@yebeyt/stats";
import { readJSON, writeJSON, type KeyValueStorage } from "../reader/store";

export type StatsEvent = (typeof STATS_EVENTS)[number] | "game-finished";
export type StatsKind = (typeof GAME_KINDS)[number];
export type StatsItem = { view: string } | { event: Exclude<StatsEvent, "game-finished"> } | { event: "game-finished"; kind: StatsKind };

export const visitorKey = "stats.visitor";
export const enabledKey = "stats.enabled";

/** The most items waiting to be sent: when there are more, the oldest go. */
export const queueLimit = 50;
/** The longest an item waits before it is sent (a page that is hidden or left sends at once). */
export const flushMs = 30_000;

export type StatsEnvironment = {
  /** Whether counting happens at all here (the production site on its own host; see `lib/stats/index.ts`). */
  active: () => boolean;
  storage: KeyValueStorage;
  now: () => Date;
  makeId: () => string;
  device: () => "phone" | "tablet" | "desktop";
  language: () => string;
  /** Sends the body to `/api/v1/stats`; any failure is dropped by the queue. */
  post: (body: string) => Promise<unknown>;
  schedule: (run: () => void, ms: number) => () => void;
};

/** The local date of the device, «2026-12-01»: the visitor's number is made anew when it changes. */
export const dayOf = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const isVisitor = (value: unknown): value is { day: string; id: string } => typeof value === "object" && value !== null && typeof (value as { day?: unknown }).day === "string" && typeof (value as { id?: unknown }).id === "string";

/**
 * The usage counter (the phone's StatsCenter): screens and a few named events wait here and are sent in batches, at most every 30 seconds and when the page is hidden.
 * Nothing about the person is in it: no name, text or account, and the visitor is a random number the browser makes again every day and keeps only here. A switch
 * (`stats.enabled`, on when absent) stops it and empties the queue. Nothing waits for it: a failure drops the batch, and there is no retry.
 */
export class StatsQueue {
  private items: StatsItem[] = [];
  private cancel: (() => void) | undefined;

  constructor(private readonly env: StatsEnvironment) {}

  get enabled(): boolean {
    return readJSON(this.env.storage, enabledKey) !== false;
  }

  /** The switch of «آمار استفاده»: off sends nothing and drops what waits. */
  setEnabled(on: boolean): void {
    writeJSON(this.env.storage, enabledKey, on);
    if (!on) this.clear();
  }

  get pending(): readonly StatsItem[] {
    return this.items;
  }

  add(item: StatsItem): void {
    if (!this.env.active() || !this.enabled) return;
    const last = this.items.at(-1);
    if ("view" in item && last && "view" in last && last.view === item.view) return;
    this.items = [...this.items, item].slice(-queueLimit);
    this.cancel ??= this.env.schedule(() => this.flush(), flushMs);
  }

  /** Sends what waits, once. */
  flush(): void {
    const items = this.items;
    this.clear();
    if (items.length === 0 || !this.enabled || !this.env.active()) return;
    const body = JSON.stringify({ app: "web", version: "1.0", system: "0", device: this.env.device(), lang: this.env.language(), visitor: this.visitor(), items });
    void this.env.post(body).catch(() => undefined);
  }

  private clear(): void {
    this.items = [];
    this.cancel?.();
    this.cancel = undefined;
  }

  /** Today's random id: kept with its day, replaced when the day changes, never tied to an account. */
  private visitor(): string {
    const today = dayOf(this.env.now());
    const saved = readJSON(this.env.storage, visitorKey);
    if (isVisitor(saved) && saved.day === today) return saved.id;
    const id = this.env.makeId();
    writeJSON(this.env.storage, visitorKey, { day: today, id });
    return id;
  }
}
