/** The press-and-hold ring of the fal (Fal/FalHold.swift): it fills over two seconds while a finger is down, and letting go early drains it back to nothing (no penalty). */
export const holdSeconds = 2;
export const drainSeconds = 0.35;

type Phase = { kind: "idle" } | { kind: "holding"; since: number } | { kind: "draining"; from: number; since: number } | { kind: "done" };

/**
 * The ring's state, with no clock of its own: every call says what time it is (in milliseconds), so the page's frames and the tests drive it the same way.
 * It is immutable: each call answers the next state.
 */
export class FalHold {
  private constructor(
    private readonly phase: Phase,
    private readonly now: number,
  ) {}

  static readonly idle = new FalHold({ kind: "idle" }, 0);

  /** How full the ring is, from 0 to 1. */
  get progress(): number {
    const { phase, now } = this;
    switch (phase.kind) {
      case "idle":
        return 0;
      case "holding":
        return Math.min(1, Math.max(0, (now - phase.since) / 1000 / holdSeconds));
      case "draining":
        return phase.from * Math.max(0, 1 - (now - phase.since) / 1000 / drainSeconds);
      case "done":
        return 1;
    }
  }

  /** A finger is down or the ring is draining: frames matter. */
  get isActive(): boolean {
    return this.phase.kind === "holding" || this.phase.kind === "draining";
  }

  get isHolding(): boolean {
    return this.phase.kind === "holding";
  }

  get isDone(): boolean {
    return this.phase.kind === "done";
  }

  /** The haptic that goes with the ring: 0 none, 1 light (the press), 2 medium (half way), 3 the success at the end. */
  get pulse(): 0 | 1 | 2 | 3 {
    switch (this.phase.kind) {
      case "holding":
        return this.progress >= 0.5 ? 2 : 1;
      case "done":
        return 3;
      default:
        return 0;
    }
  }

  /** A finger goes down. It starts over, even while the ring drains; a ring that is full stays full. */
  press(at: number): FalHold {
    return this.isDone ? this : new FalHold({ kind: "holding", since: at }, at);
  }

  /** Lets go. `completed` is true when the ring had been held to the end (it completes, once, here or in `advance`). */
  release(at: number): { hold: FalHold; completed: boolean } {
    const moved = this.advance(at);
    if (moved.completed) return moved;
    if (moved.hold.phase.kind !== "holding") return moved;
    const held = moved.hold.progress;
    return { hold: new FalHold(held > 0 ? { kind: "draining", from: held, since: at } : { kind: "idle" }, at), completed: false };
  }

  /** Moves the clock on. `completed` is true exactly once: when the ring completes. */
  advance(at: number): { hold: FalHold; completed: boolean } {
    const { phase } = this;
    if (phase.kind === "holding" && (at - phase.since) / 1000 >= holdSeconds) return { hold: new FalHold({ kind: "done" }, at), completed: true };
    if (phase.kind === "draining" && (at - phase.since) / 1000 >= drainSeconds) return { hold: new FalHold({ kind: "idle" }, at), completed: false };
    return { hold: new FalHold(phase, at), completed: false };
  }

  /** «باز کن» from the keyboard or a screen reader: opens at once. */
  finish(): FalHold {
    return new FalHold({ kind: "done" }, this.now);
  }

  reset(): FalHold {
    return FalHold.idle;
  }
}
