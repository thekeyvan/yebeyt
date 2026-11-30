import { falPageCardPng } from "../../../lib/cards/falPageCard";

export const alt = "فال حافظ آنلاین";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image(): Promise<Response> {
  return new Response(new Uint8Array(await falPageCardPng()), { headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=86400" } });
}
