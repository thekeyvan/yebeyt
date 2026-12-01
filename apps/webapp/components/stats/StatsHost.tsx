"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { statsQueue, trackView } from "../../lib/stats";

/** Counts the screens opened and sends what waits when the page is hidden or left (see `lib/stats/queue.ts`). Draws nothing. */
export function StatsHost() {
  const pathname = usePathname();
  useEffect(() => trackView(pathname), [pathname]);
  useEffect(() => {
    const flush = () => statsQueue().flush();
    const onVisibility = () => document.visibilityState === "hidden" && flush();
    addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  return null;
}
