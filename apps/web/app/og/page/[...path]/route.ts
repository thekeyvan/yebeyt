import { poemCardPng, sectionCardPng } from "../../../../lib/cards/ogPoetry";
import { notFound, pngResponse } from "../../../../lib/cards/response";
import { getEntry } from "../../../../lib/poetry/pages";
import { isReserved } from "../../../../lib/poetry/reserved";

/** The picture of a section or a poem, by the address of its page: `/og/page/hafez/ghazal/sh3`. */
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (isReserved(path[0] ?? "")) return notFound();
  const entry = await getEntry(`/${path.join("/")}`);
  if (!entry) return notFound();
  return pngResponse(entry.kind === "poem" ? await poemCardPng(entry) : await sectionCardPng(entry));
}
