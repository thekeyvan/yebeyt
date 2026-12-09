import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/config";

export default function robots(): MetadataRoute.Robots {
  // The link pages are kept out of search results by their own noindex tag; a crawler must be allowed in to read it. The sharing pictures (/og/) are not under /api/.
  // GPTBot and ClaudeBot collect training data (they asked for 140,000 pages each in three days) and bring no visitors; both honour robots.txt. The search bots stay allowed by the rule for everyone.
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: "/api/" },
      { userAgent: ["GPTBot", "ClaudeBot"], disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap-index.xml`,
    host: SITE_URL,
  };
}
