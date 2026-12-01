import { SITE_URL } from "../../lib/config";
import { sitemapIds } from "../../lib/poetry/sitemap";

export const dynamic = "force-static";

/** The sitemap index: every file `app/sitemap.ts` generates (`/sitemap/0.xml`, …). Next writes the files but no index of them. */
export function GET() {
  const files = sitemapIds().map((id) => `  <sitemap><loc>${SITE_URL}/sitemap/${id}.xml</loc></sitemap>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.join("\n")}\n</sitemapindex>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
