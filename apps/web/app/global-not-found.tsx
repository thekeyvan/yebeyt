import type { Metadata } from "next";
import { Analytics } from "../components/site/Analytics";
import { FontPreloads } from "../components/site/FontPreloads";
import { NotFound } from "../components/poetry/NotFound";
import "./tokens.css";
import "./globals.css";
import "./site.css";
import "./poetry.css";

export const metadata: Metadata = { title: "این صفحه پیدا نشد · یه بیت" };

/**
 * The 404 of every address no page answers (an unknown poet, and what the proxy sends here: proxy.ts). There are two root layouts (Persian and
 * English), so no layout can wrap it; it draws the same page as `[poet]/not-found.tsx`, whole, in its own <html>.
 */
export default function GlobalNotFound() {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <FontPreloads />
        <NotFound />
        <Analytics />
      </body>
    </html>
  );
}
