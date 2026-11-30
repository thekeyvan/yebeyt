import { falEntry, parseN } from "../../../../lib/fal/entry";
import { falHeaders, notFound } from "../../../../lib/fal/http";

/** One fal: the first couplet of ghazal `n` and its reading, as JSON. */
export async function GET(_request: Request, { params }: { params: Promise<{ n: string }> }): Promise<Response> {
  const entry = await falEntry(parseN((await params).n));
  if (!entry) return notFound();
  return Response.json(entry, { headers: falHeaders() });
}
