"use client";

import { useRouter } from "next/navigation";
import { useGame } from "../games/GameCover";

/** Puts another page in the game cover's place: over a page of the app the address is replaced; a game opened by its link has no page of the app under it, so the page is loaded afresh. */
export function useReplace(): (url: string) => void {
  const router = useRouter();
  const { modal } = useGame();
  return (url) => (modal ? router.replace(url) : window.location.replace(url));
}
