import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Analytics } from "../../components/site/Analytics";
import { FontPreloads } from "../../components/site/FontPreloads";
import { SITE_URL } from "../../lib/config";
import "../tokens.css";
import "../globals.css";
import "../site.css";
import "../home.css";
import "../poetry.css";
import "../fal.css";
import "../games.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "یه بیت · هر بیت، یه بازی", template: "%s · یه بیت" },
  description: "یه بیت: شعر فارسی، بازی با بیت‌ها و مشاعره با دوستات.",
  icons: { icon: "/icon.png" },
  openGraph: { siteName: "یه بیت", locale: "fa_IR", type: "website" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#F1EFEA" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <FontPreloads />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
