import type { Metadata } from "next";
import { FalScreen } from "../../../../components/fal/FalScreen";

export const metadata: Metadata = { title: "فال‌های من", robots: { index: false } };

/** The past fals, opened by their link. */
export default function FalHistoryPage() {
  return <FalScreen modal={false} start="history" />;
}
