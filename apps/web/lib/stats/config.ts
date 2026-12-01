/** The site's id in Umami; read when the site is built, so without it nothing is counted and the stats routes answer 404. */
export const websiteId = (): string => process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID ?? "";
/** Where Umami listens on Railway's private network (server side only, read at run time). */
export const umamiUrl = (): string => (process.env.UMAMI_URL ?? "").replace(/\/$/, "");
