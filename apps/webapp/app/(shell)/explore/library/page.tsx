import type { Metadata } from "next";
import { siteCanonical } from "../../../../lib/reader/metadata";
import { LibraryScreen } from "../../../../components/library/LibraryScreen";

export const metadata: Metadata = { title: "کتابخونه", alternates: { canonical: siteCanonical("/poets") } };

/** `?poet=<slug>` shows only that poet's books. */
export default async function LibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { poet } = await searchParams;
  return <LibraryScreen poet={Array.isArray(poet) ? poet[0] : poet} />;
}
