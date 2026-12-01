import type { Metadata } from "next";
import { FalScreen } from "../../../../components/fal/FalScreen";
import { parseFalPair } from "../../../../lib/fal/routes";

export const metadata: Metadata = { title: "فال دونفره", robots: { index: false } };

/** A فال دونفره opened by its address: the cover is just there, and closing goes to the games tab. Opened inside the app, `@game` shows it instead. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { gameId, friend } = parseFalPair(await searchParams);
  return <FalScreen modal={false} start={{ pair: { ...(gameId && { gameId }), ...(friend && { friend: { username: friend, displayName: null, avatar: null } }) } }} />;
}
