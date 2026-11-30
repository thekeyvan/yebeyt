import { falStoryPng } from "../../../../../lib/cards/falCard";
import { falEntry, parseN } from "../../../../../lib/fal/entry";
import { falHeaders, notFound } from "../../../../../lib/fal/http";

/** The story picture of fal `n`. */
export async function GET(_request: Request, { params }: { params: Promise<{ n: string }> }): Promise<Response> {
  const entry = await falEntry(parseN((await params).n));
  if (!entry) return notFound();
  return new Response(new Uint8Array(await falStoryPng(entry)), { headers: falHeaders({ "Content-Type": "image/png" }) });
}
