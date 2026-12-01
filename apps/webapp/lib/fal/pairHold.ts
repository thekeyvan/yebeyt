import { FalHold } from "./hold";

/**
 * The two rings of a فال دونفره (Fal/FalPairHold.swift): mine follows my finger, theirs follows what the socket says about the other finger. Each is a `FalHold`
 * (it fills over two seconds). The server decides when the divan opens (both held together for two seconds), so a ring that is full only waits: `fal.opened` is
 * what ends it. When somebody lets go while both held, the server sends `fal.reset` and both start again. Immutable: each call answers the next state, and takes
 * the time (in milliseconds) it happens at.
 */
export class FalPairHold {
  private constructor(
    readonly mine: FalHold,
    readonly theirs: FalHold,
    /** My finger is down. */
    readonly fingerDown: boolean,
    /** The other finger is down, as the server last said. */
    readonly theirHolding: boolean,
    /** The ghazal, once the server opened the divan. */
    readonly path: string | undefined,
  ) {}

  static readonly idle = new FalPairHold(FalHold.idle, FalHold.idle, false, false, undefined);

  get isOpened(): boolean {
    return this.path !== undefined;
  }

  /** A frame at a time matters while a ring is filling or draining. */
  get isActive(): boolean {
    return this.mine.isActive || this.theirs.isActive;
  }

  /** The haptic of my ring (see `FalHold.pulse`); the success is the opening, not a full ring, since the server may still wait. */
  get pulse(): 0 | 1 | 2 | 3 {
    return this.isOpened ? 3 : (Math.min(this.mine.pulse, 2) as 0 | 1 | 2);
  }

  private next(change: Partial<{ mine: FalHold; theirs: FalHold; fingerDown: boolean; theirHolding: boolean; path: string }>): FalPairHold {
    return new FalPairHold(change.mine ?? this.mine, change.theirs ?? this.theirs, change.fingerDown ?? this.fingerDown, change.theirHolding ?? this.theirHolding, change.path ?? this.path);
  }

  /** A ring that was filled to the end has nothing to drain: it empties at once. */
  private static letGo(ring: FalHold, at: number): FalHold {
    const { hold } = ring.release(at);
    return hold.isDone ? hold.reset() : hold;
  }

  /** My finger went down. `send` is true when the server should be told (once per touch). */
  press(at: number): { state: FalPairHold; send: boolean } {
    if (this.fingerDown || this.isOpened) return { state: this, send: false };
    return { state: this.next({ fingerDown: true, mine: this.mine.press(at) }), send: true };
  }

  /** My finger lifted. */
  release(at: number): { state: FalPairHold; send: boolean } {
    if (!this.fingerDown) return { state: this, send: false };
    return { state: this.next({ fingerDown: false, mine: FalPairHold.letGo(this.mine, at) }), send: true };
  }

  /** The other finger went down or lifted. */
  theirHold(holding: boolean, at: number): FalPairHold {
    if (this.isOpened || holding === this.theirHolding) return this;
    return this.next({ theirHolding: holding, theirs: holding ? this.theirs.press(at) : FalPairHold.letGo(this.theirs, at) });
  }

  /** `fal.reset`: both rings are empty; a finger that is still down starts its ring again. */
  reset(at: number): FalPairHold {
    if (this.isOpened) return this;
    return this.next({ mine: this.fingerDown ? FalHold.idle.press(at) : FalHold.idle, theirs: this.theirHolding ? FalHold.idle.press(at) : FalHold.idle });
  }

  /** `fal.opened` (or the game read later): the ghazal. Both rings are full. */
  open(path: string): FalPairHold {
    if (this.isOpened) return this;
    return this.next({ path, fingerDown: false, mine: this.mine.finish(), theirs: this.theirs.finish() });
  }

  /** The socket was lost and came back: the server let go of me when my last socket closed, and I may have missed the other finger lifting. Both fingers are taken as up and both rings are empty (a finger that is really still down is told again by its next press). */
  cleared(): FalPairHold {
    if (this.isOpened) return this;
    return new FalPairHold(FalHold.idle, FalHold.idle, false, false, undefined);
  }

  advance(at: number): FalPairHold {
    return this.next({ mine: this.mine.advance(at).hold, theirs: this.theirs.advance(at).hold });
  }

  /** «نگه دار…», «نگه داشتی، منتظر سارا». */
  myLine(other: string): string {
    if (!this.fingerDown) return "نگه دار…";
    return this.theirHolding ? "نگه داشتی" : `نگه داشتی، منتظر ${other}`;
  }

  /** «نگه داشته، منتظر توئه», «نگه داشته», «هنوز نگه نداشته». */
  get theirLine(): string {
    if (!this.theirHolding) return "هنوز نگه نداشته";
    return this.fingerDown ? "نگه داشته" : "نگه داشته، منتظر توئه";
  }
}
