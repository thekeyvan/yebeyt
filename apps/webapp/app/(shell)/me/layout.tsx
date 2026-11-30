import type { Metadata } from "next";
import type { ReactNode } from "react";

/** The person's own pages: a search engine has nothing to index here. */
export const metadata: Metadata = { robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
