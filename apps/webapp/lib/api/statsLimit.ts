/**
 * How often one browser may post usage stats through the door: a fixed window kept in memory, keyed on the client's address as Railway gives it
 * (`x-real-ip`). The address is only a key here: it is never sent to the server, logged or kept past the window. The server sees the door's one address,
 * so this is what keeps one visitor's loop from using everyone's budget there.
 */
export function createStatsLimit(limit = 30, windowMs = 60_000, now: () => number = Date.now) {
  const windows = new Map<string, { resetAt: number; count: number }>();
  return {
    /** True when the call is allowed (and counted). */
    take(address: string): boolean {
      const t = now();
      if (windows.size > 10_000) for (const [key, w] of windows) if (w.resetAt <= t) windows.delete(key);
      const w = windows.get(address);
      if (!w || w.resetAt <= t) {
        windows.set(address, { resetAt: t + windowMs, count: 1 });
        return true;
      }
      w.count += 1;
      return w.count <= limit;
    },
  };
}
