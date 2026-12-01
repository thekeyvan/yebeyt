/**
 * The link pages open in the app (and the App Clip does). Poet, section and poem addresses stay in the browser: the app's AppLink opens only these
 * three, so claiming more would open the app on its last screen. Add the poetry paths when the app can open them (app slice 9).
 */
const components = ["c", "g", "i"].map((segment) => ({ "/": `/${segment}/*` }));

/** What Universal Links and the App Clip need from yebeyt.com (served at /.well-known/apple-app-site-association). */
export const aasa = {
  applinks: { details: [{ appIDs: ["95YDC2AP63.com.yebeyt.app"], components }] },
  appclips: { apps: ["95YDC2AP63.com.yebeyt.app.Clip"] },
};
