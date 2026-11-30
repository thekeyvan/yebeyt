import type { Metadata } from "next";
import { siteCanonical } from "../../../../lib/reader/metadata";
import { LibraryScreen } from "../../../../components/library/LibraryScreen";

export const metadata: Metadata = { title: "کتابخونه", alternates: { canonical: siteCanonical("/poets") } };

export default function LibraryPage() {
  return <LibraryScreen />;
}
