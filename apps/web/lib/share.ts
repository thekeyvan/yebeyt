// What every page says to a link preview and to Safari's app banner: one picture per page, drawn by lib/cards and served under /og/.
import type { Metadata } from "next";
import { CARDS_VERSION } from "./cards/version";
import { APP_STORE_ID, SITE_URL } from "./config";

/** The size of every sharing picture. */
export const SHARE_SIZE = { width: 1200, height: 630 } as const;

/** A sharing picture: the path of its route under /og/ and its alt text. */
export type ShareImage = { path: string; alt: string };

export const HOME_SHARE: ShareImage = { path: "/og/home", alt: "یه بیت: هر بیت، یه بازی" };
export const GAMES_SHARE: ShareImage = { path: "/og/games", alt: "بازی با شعر · یه بیت" };
export const FAL_SHARE: ShareImage = { path: "/og/fal", alt: "فال حافظ آنلاین" };
export const poetShare = (slug: string, nickname: string): ShareImage => ({ path: `/og/poet/${slug}`, alt: `دیوان ${nickname} · یه بیت` });
/** A section or a poem; `title` is what the picture says. */
export const pageShare = (path: string, title: string): ShareImage => ({ path: `/og/page${path}`, alt: `${title} · یه بیت` });

/** The Smart App Banner tag of a page, or null until the app's App Store id is known (config.ts). */
export function appBanner(path: string, appStoreId: string = APP_STORE_ID): string | null {
  return appStoreId ? `app-id=${appStoreId}, app-argument=${SITE_URL}${path}` : null;
}

/** The metadata with the picture in Open Graph and Twitter tags (absolute address, size, alt) and, when there is an id, the app banner. */
export function withShare(meta: Metadata, path: string, image: ShareImage, appStoreId: string = APP_STORE_ID): Metadata {
  const url = `${SITE_URL}${image.path}?v=${CARDS_VERSION}`;
  const { title, description } = meta.openGraph ?? {};
  const banner = appBanner(path, appStoreId);
  return {
    ...meta,
    openGraph: { ...meta.openGraph, images: [{ url, ...SHARE_SIZE, alt: image.alt, type: "image/png" }] },
    twitter: { card: "summary_large_image", title: typeof title === "string" ? title : undefined, description, images: [{ url, alt: image.alt }] },
    ...(banner ? { other: { ...meta.other, "apple-itunes-app": banner } } : {}),
  };
}
