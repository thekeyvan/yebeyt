import type { MetadataRoute } from "next";
import { sitemapIds, sitemapUrls } from "../lib/poetry/sitemap";

export const generateSitemaps = async () => sitemapIds().map((id) => ({ id }));

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  return sitemapUrls(Number(await props.id)).map((url) => ({ url }));
}
