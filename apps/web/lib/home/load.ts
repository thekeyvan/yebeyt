import { readData } from "../data";
import { hafezMostRead } from "./mostRead";
import { libraryPoets, poetBySlug } from "./poets";
import { todayCouplet } from "./today";
import type { Library } from "./types";

/** How many poets the row shows. */
export const POETS_IN_ROW = 8;

/** Everything the home page reads from the bundled data, for the Tehran day of `date`. */
export function loadHome(date: Date = new Date()) {
  const { couplet, dateLine } = todayCouplet(date);
  const poets = libraryPoets();
  return {
    couplet,
    dateLine,
    poet: poetBySlug(couplet.poet)!,
    poets: poets.slice(0, POETS_IN_ROW),
    poetCount: poets.length,
    bookCount: readData<Library>("library.json").books.length,
    mostRead: hafezMostRead(),
  };
}
