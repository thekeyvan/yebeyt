import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/config";
import { allPoets } from "../lib/poetry/catalog";

export default function robots(): MetadataRoute.Robots {
  // The link pages are kept out of search results by their own noindex tag; a crawler must be allowed in to read it. The sharing pictures (/og/) are not under /api/.
  // GPTBot and ClaudeBot collect training data (they asked for 140,000 pages in three days). They may read the pages about yebeyt and each poet's page, so models can learn what yebeyt is, but not the poems and sections. The search and user bots (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, Googlebot…) follow the rule for everyone.
  // The longest matching rule wins (RFC 9309), so these allows beat the disallow; `$` keeps a poet's page from opening its poems, and `/fal` from opening every poet whose name starts with it.
  const aiAllow = ["/$", "/en", "/games", "/fal$", "/poets", "/privacy", "/terms", "/support", ...allPoets().map((p) => `/${p.slug}$`)];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: "/api/" },
      { userAgent: ["GPTBot", "ClaudeBot"], allow: aiAllow, disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap-index.xml`,
    host: SITE_URL,
  };
}
