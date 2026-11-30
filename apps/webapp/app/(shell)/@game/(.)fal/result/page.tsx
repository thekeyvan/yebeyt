import { notFound } from "next/navigation";
import { FalScreen } from "../../../../../components/fal/FalScreen";
import { parseFalResult } from "../../../../../lib/fal/routes";

/** A fal's result opened from inside the app (the chat card's «ببین»): it rises over the page it came from, and closing goes back to it. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const result = parseFalResult(await searchParams);
  if (!result) notFound();
  return <FalScreen modal={true} start={{ result }} />;
}
