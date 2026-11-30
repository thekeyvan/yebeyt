/** Nothing a fal answers is for search engines (robots.txt will keep /api/ out too), and a ghazal never changes, so a day is cached. */
export const falHeaders = (extra: Record<string, string> = {}): Record<string, string> => ({
  "X-Robots-Tag": "noindex",
  "Cache-Control": "public, max-age=86400",
  ...extra,
});

export const notFound = (): Response => new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
