/**
 * The tracker's `before-send` hook (see components/site/Analytics.tsx, which inlines this function's source: it must not use anything outside
 * itself, and no syntax that compiles to a helper). It sends no title (titles carry poem text and usernames), turns the link pages' addresses
 * (`/i/<username>`, `/c/<code>`, `/g/<code>`, and the same under `/en`) into a pattern, and cuts every outside referrer down to its origin.
 */
export function ybStatsBeforeSend(type: string, payload: Record<string, unknown>): Record<string, unknown> {
  function tidy(value: unknown, outside: boolean): unknown {
    if (typeof value !== "string" || !value) return value;
    try {
      var url = new URL(value, location.href);
      if (outside && url.origin !== location.origin) return url.origin;
      var found = url.pathname.match(/^(\/en)?\/(i|c|g)\/[^/]+\/?$/);
      var path = found ? (found[1] || "") + "/" + found[2] + "/*" : url.pathname;
      return value.charAt(0) === "/" ? path : url.origin + path;
    } catch (error) {
      return "";
    }
  }
  var copy: Record<string, unknown> = {};
  for (var key in payload) if (key !== "title") copy[key] = payload[key];
  copy.url = tidy(payload.url, false);
  copy.referrer = tidy(payload.referrer, true);
  return copy;
}
