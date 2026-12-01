import { makeBeforeSend, UMAMI_FIELDS } from "@yebeyt/stats";
import { websiteId } from "../../lib/stats/config";

/**
 * Visit counting with our own Umami (no cookies, no storage; the tracker and its calls pass through /api/stats, see app/api/stats). Renders
 * nothing outside a production build or until the website id is set.
 */
export function Analytics() {
  const id = websiteId();
  if (process.env.NODE_ENV !== "production" || !id) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `window.ybStatsBeforeSend=(${makeBeforeSend.toString()})(${JSON.stringify(UMAMI_FIELDS)})` }} />
      <script
        defer
        src="/api/stats/script.js"
        data-website-id={id}
        data-host-url="/api/stats"
        data-domains="yebeyt.com"
        data-do-not-track="true"
        data-exclude-search="true"
        data-exclude-hash="true"
        data-before-send="ybStatsBeforeSend"
      />
    </>
  );
}
