import type { Metadata } from "next";
import type { ReactNode } from "react";
import { MessagesLayout } from "../../../components/messages/MessagesLayout";

/** Messages are personal: a search engine has nothing to index here. */
export const metadata: Metadata = { robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <MessagesLayout>{children}</MessagesLayout>;
}
