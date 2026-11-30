import type { Metadata } from "next";
import { siteCanonical } from "../../../../../lib/reader/metadata";
import { BookScreen } from "../../../../../components/library/BookScreen";

/** The same book or section on yebeyt.com is the one search engines index. */
export async function generateMetadata({ params }: { params: Promise<{ path: string[] }> }): Promise<Metadata> {
  return { alternates: { canonical: siteCanonical(`/${(await params).path.join("/")}`) } };
}

export default async function BookPage({ params }: { params: Promise<{ path: string[] }> }) {
  return <BookScreen segments={(await params).path} />;
}
