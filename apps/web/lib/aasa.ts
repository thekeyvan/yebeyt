import { RESERVED_SEGMENTS } from "./poetry/reserved";

/** The first segments of the link pages: the app opens these (and the App Clip does). */
const LINK_PAGES = ["c", "i", "g"];

/**
 * Apple tries the components in order and the first that matches decides: the pages of the site stay in the browser (the home, then every reserved
 * first segment that is not a link page, each with what is below it), the link pages open in the app, and any other address is a poet, a section or a poem.
 */
const components = [
  { "/": "/", exclude: true },
  ...RESERVED_SEGMENTS.filter((segment) => !LINK_PAGES.includes(segment)).flatMap((segment) => [{ "/": `/${segment}`, exclude: true }, { "/": `/${segment}/*`, exclude: true }]),
  ...LINK_PAGES.map((segment) => ({ "/": `/${segment}/*` })),
  { "/": "/*" },
];

/** What Universal Links and the App Clip need from yebeyt.com (served at /.well-known/apple-app-site-association). */
export const aasa = {
  applinks: { details: [{ appIDs: ["95YDC2AP63.com.yebeyt.app"], components }] },
  appclips: { apps: ["95YDC2AP63.com.yebeyt.app.Clip"] },
};
