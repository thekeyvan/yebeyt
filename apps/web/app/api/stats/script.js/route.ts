import { umamiUrl, websiteId } from "../../../../lib/stats/config";

/** The visit counter's script, served from our own address so the browser never talks to Umami (see ../api/send/route.ts). */
export async function GET(): Promise<Response> {
  if (!umamiUrl() || !websiteId()) return new Response("Not found", { status: 404 });
  try {
    const upstream = await fetch(`${umamiUrl()}/script.js`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000) });
    if (!upstream.ok) return new Response("Bad gateway", { status: 502 });
    return new Response(await upstream.text(), { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
  } catch {
    return new Response("Bad gateway", { status: 502 });
  }
}
