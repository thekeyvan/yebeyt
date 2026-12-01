import type { Metadata } from "next";
import { GameLinkPage } from "../../../components/play/FriendLayers";

export const metadata: Metadata = { title: "بازی با دوست", robots: { index: false } };

/** A game's link opened here (`yebeyt.com/g/<code>` has «روی وب باز کن» to it): it joins the game and opens it. Opened inside the app (from a chat), `@game` shows it instead. */
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <GameLinkPage modal={false} code={(await params).code} />;
}
