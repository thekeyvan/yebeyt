/** A sharing picture as a response: kept a day by browsers and a year by the CDN (the data only changes with a deploy). */
export const pngResponse = (png: Buffer): Response =>
  new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400, s-maxage=31536000" } });

export const notFound = (): Response => new Response(null, { status: 404 });
