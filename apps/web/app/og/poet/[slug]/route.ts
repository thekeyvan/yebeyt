import { poetCardPng } from "../../../../lib/cards/ogPoetry";
import { notFound, pngResponse } from "../../../../lib/cards/response";
import { getPoet } from "../../../../lib/poetry/pages";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const view = getPoet((await params).slug);
  return view ? pngResponse(await poetCardPng(view)) : notFound();
}
