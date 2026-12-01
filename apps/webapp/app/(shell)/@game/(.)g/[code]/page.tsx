import { GameLinkPage } from "../../../../../components/play/FriendLayers";

/** A game's link opened from inside the app (a link in a chat): it joins the game, which takes its place over the page it came from. */
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <GameLinkPage modal code={(await params).code} />;
}
