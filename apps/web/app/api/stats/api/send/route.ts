import { umamiUrl, websiteId } from "../../../../../lib/stats/config";

const MAX_BYTES = 8 * 1024;
/** The tracker holds a counted link until its send settles, so a slow Umami must not hold anyone for long. */
const UPSTREAM_MS = 1500;

/**
 * Where the visit counter posts (`data-host-url="/api/stats"`). The browser never talks to Umami: this server passes the call on with only the
 * content type, the user agent (Umami reads the browser and system from it) and the cache token, and none of the visitor's address, cookies or
 * referrer. Umami then sees only this server's private address, so it stores no IP, and its visitor hash cannot tell people apart beyond their
 * browser; the price is that the country is not counted. A failed call is a 204: counting must never break a page.
 */
export async function POST(request: Request): Promise<Response> {
  const id = websiteId();
  if (!umamiUrl() || !id) return new Response("Not found", { status: 404 });
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Forbidden", { status: 403 });
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return new Response("Unsupported", { status: 415 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return new Response("Too large", { status: 413 });
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BYTES) return new Response("Too large", { status: 413 });
  let website: unknown;
  try {
    website = (JSON.parse(body) as { payload?: { website?: unknown } } | null)?.payload?.website;
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (website !== id) return new Response("Bad request", { status: 400 });

  const headers: Record<string, string> = { "content-type": "application/json" };
  for (const name of ["user-agent", "x-umami-cache"]) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }
  try {
    const upstream = await fetch(`${umamiUrl()}/api/send`, { method: "POST", headers, body, signal: AbortSignal.timeout(UPSTREAM_MS) });
    const answer: Record<string, string> = { "Cache-Control": "no-store" };
    const type = upstream.headers.get("content-type");
    const cache = upstream.headers.get("x-umami-cache");
    if (type) answer["Content-Type"] = type;
    if (cache) answer["x-umami-cache"] = cache;
    return new Response(upstream.status === 204 ? null : await upstream.text(), { status: upstream.status, headers: answer });
  } catch {
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
}
