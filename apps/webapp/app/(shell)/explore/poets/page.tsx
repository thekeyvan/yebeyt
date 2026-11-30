import type { Metadata } from "next";
import { siteCanonical } from "../../../../lib/reader/metadata";
import { AllPoetsScreen } from "../../../../components/library/AllPoetsScreen";

export const metadata: Metadata = { title: "شاعرها", alternates: { canonical: siteCanonical("/poets") } };

export default function PoetsPage() {
  return <AllPoetsScreen />;
}
