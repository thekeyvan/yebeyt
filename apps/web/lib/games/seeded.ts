// Mirrors apps/webapp/lib/games/seeded.ts (and the phone's `SeededGenerator`, splitmix64): the same numbers for the same seed, so the day's puzzle is the same everywhere.
// Only `next` and `below` are needed here: the keyboard (the part that shuffles) is drawn after the word is chosen, so it cannot change the pick.
const word = (value: bigint): bigint => BigInt.asUintN(64, value);

export class SeededGenerator {
  private state: bigint;

  constructor(seed: bigint) {
    this.state = word(seed);
  }

  next(): bigint {
    this.state = word(this.state + 0x9e3779b97f4a7c15n);
    let z = this.state;
    z = word((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
    z = word((z ^ (z >> 27n)) * 0x94d049bb133111ebn);
    return z ^ (z >> 31n);
  }

  /** A number from 0 up to, not including, `count`. */
  below(count: number): number {
    return Number(this.next() % BigInt(count));
  }
}
