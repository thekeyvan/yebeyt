/**
 * The tracker's `before-send` hook (see components/site/Analytics.tsx, which inlines this function's source: it must not use anything outside
 * itself, and no syntax that compiles to a helper). It sends only the fields Umami needs (no title, which carries poem text and usernames, no data, tag, id or salt), turns the link pages' addresses
 * (`/i/…`, `/c/…`, `/g/…` at any depth, and the same under `/en`) into a pattern, and cuts every outside referrer down to its origin.
 */
export function ybStatsBeforeSend(type: string, payload: Record<string, unknown>): Record<string, unknown> {
  function tidy(value: unknown, outside: boolean): unknown {
    if (typeof value !== "string" || !value) return value;
    try {
      var url = new URL(value, location.href);
      if (outside && url.origin !== location.origin) return url.origin;
      var found = url.pathname.match(/^(\/en)?\/(i|c|g)\/.+$/);
      var path = found ? (found[1] || "") + "/" + found[2] + "/*" : url.pathname;
      return value.charAt(0) === "/" ? path : url.origin + path;
    } catch (error) {
      return "";
    }
  }
  var allowed = ["website", "hostname", "url", "referrer", "screen", "language", "name"];
  var copy: Record<string, unknown> = {};
  for (var i = 0; i < allowed.length; i++) if (payload[allowed[i]!] !== undefined) copy[allowed[i]!] = payload[allowed[i]!];
  copy.url = tidy(payload.url, false);
  copy.referrer = tidy(payload.referrer, true);
  return copy;
}
