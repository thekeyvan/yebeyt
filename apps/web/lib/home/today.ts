import { readData } from "../data";
import { persianDateLine, tehranDayNumber } from "../tehran";
import type { DeckCouplet } from "./types";

/** Today's couplet: the deck's entry at the Tehran day number modulo the deck's length, so it is the same for everyone all day. */
export function pickToday(deck: readonly DeckCouplet[], date: Date): DeckCouplet {
  return deck[tehranDayNumber(date) % deck.length]!;
}

export function todayCouplet(date: Date = new Date()): { couplet: DeckCouplet; dateLine: string } {
  return { couplet: pickToday(readData<DeckCouplet[]>("games.json"), date), dateLine: persianDateLine(date) };
}
