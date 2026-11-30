import type { Metadata } from "next";
import { siteCanonical } from "../../../../../lib/reader/metadata";
import { PoetScreen } from "../../../../../components/library/PoetScreen";

/** The poet's page on yebeyt.com is the one search engines index. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return { alternates: { canonical: siteCanonical(`/${(await params).slug}`) } };
}

export default async function PoetPage({ params }: { params: Promise<{ slug: string }> }) {
  return <PoetScreen slug={(await params).slug} />;
}
