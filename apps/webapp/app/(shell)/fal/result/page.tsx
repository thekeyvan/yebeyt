import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FalScreen } from "../../../../components/fal/FalScreen";
import { parseFalResult } from "../../../../lib/fal/routes";

export const metadata: Metadata = { title: "فال", robots: { index: false } };

/** A fal's result opened by its address. Opened inside the app, `@game` shows it instead. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const result = parseFalResult(await searchParams);
  if (!result) notFound();
  return <FalScreen modal={false} start={{ result }} />;
}
