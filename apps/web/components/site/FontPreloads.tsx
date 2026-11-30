import { preload } from "react-dom";

/** The two fonts every page draws first (the title and the text); the poem fonts load when a page needs them. React puts the hints in <head> once. */
export function FontPreloads() {
  for (const name of ["Lalezar-Regular", "Vazirmatn"]) preload(`/fonts/${name}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return null;
}
