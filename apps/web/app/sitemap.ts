import type { MetadataRoute } from "next";
import { sitemapEntries, sitemapIds } from "../lib/poetry/sitemap";

export const generateSitemaps = async () => sitemapIds().map((id) => ({ id }));

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  return sitemapEntries(Number(await props.id));
}
