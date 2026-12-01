import { countStats, parseStatsBatch } from "@yebeyt/stats";
import { isSameOrigin } from "../api/csrf";
import { createStatsLimit } from "./limit";

/** The most a batch may be: fifty short items are about 3 KB. */
const maxBody = 16 * 1024;

const answer = (status: number): Response => new Response(null, { status, headers: { "cache-control": "no-store" } });

/** The body, read as it arrives so a chunked one is cut off at `max` bytes: undefined when it is longer. */
async function readCapped(request: Request, max: number): Promise<string | undefined> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > max) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks).toString();
}

export type StatsDoorOptions = {
  /** Where our Umami listens (`UMAMI_URL`) and the web app's website in it (`UMAMI_WEBAPP_WEBSITE_ID`): without either nothing is sent. */
  umamiUrl: () => string;
  websiteId: () => string;
  fetch?: typeof fetch;
  /** How many posts a minute one browser may make. */
  limit?: number;
};

/**
 * The browser's usage stats (`POST /api/v1/stats`): the web app's own server checks the batch and hands it to our Umami over the private network, as
 * `apps/web` does for the site; the API server is not asked. No session is read, nothing of the page's request goes on (no address, cookie, referer or user
 * agent: Umami gets a content type and a user agent made from the batch), and each browser, told apart by `x-real-ip` as Railway gives it and only in memory,
 * may post about 30 times a minute. Answers 204 even when Umami is not set up or does not answer.
 */
export function createStatsDoor(options: StatsDoorOptions): (request: Request) => Promise<Response> {
  const limit = createStatsLimit(options.limit);
  return async (request) => {
    if (!isSameOrigin(request)) return answer(403);
    if (!limit.take(request.headers.get("x-real-ip")?.trim() || "unknown")) return answer(429);
    if (Number(request.headers.get("content-length") ?? 0) > maxBody) return answer(413);
    if (!(request.headers.get("content-type") ?? "").startsWith("application/json")) return answer(415);
    const text = await readCapped(request, maxBody);
    if (text === undefined) return answer(413);
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      return answer(400);
    }
    const batch = parseStatsBatch(value, "web");
    if (!batch) return answer(400);
    const url = options.umamiUrl();
    const website = options.websiteId();
    if (!url || !website) return answer(204);
    await countStats(url, website, batch, options.fetch);
    return answer(204);
  };
}
