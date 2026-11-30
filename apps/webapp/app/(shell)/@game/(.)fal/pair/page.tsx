import { FalScreen } from "../../../../../components/fal/FalScreen";
import { parseFalPair } from "../../../../../lib/fal/routes";

/** A فال دونفره opened from inside the app (a chat's starter or invitation): it rises over the page it came from, and closing goes back to it. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { gameId, friend } = parseFalPair(await searchParams);
  return <FalScreen modal={true} start={{ pair: { ...(gameId && { gameId }), ...(friend && { friend: { username: friend, displayName: null, avatar: null } }) } }} />;
}
