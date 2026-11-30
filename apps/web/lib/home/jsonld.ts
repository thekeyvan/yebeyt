import { SITE_URL, WEBAPP_URL, SUPPORT_EMAIL, appStoreLink } from "../config";
import type { Faq } from "./copy";

const CONTEXT = "https://schema.org";

/** On every page: the site and its search (the web app's), and who is behind it. */
export const frameJsonLd = () => [
  {
    "@context": CONTEXT,
    "@type": "WebSite",
    name: "یه بیت",
    url: SITE_URL,
    inLanguage: "fa",
    potentialAction: { "@type": "SearchAction", target: `${WEBAPP_URL}/explore/search?q={search_term_string}`, "query-input": "required name=search_term_string" },
  },
  { "@context": CONTEXT, "@type": "Organization", name: "یه بیت", url: SITE_URL, logo: `${SITE_URL}/icon.png`, email: SUPPORT_EMAIL },
];

/** The app, and the store links only once there is an id. */
export function appJsonLd(storeId: string) {
  const link = appStoreLink(storeId);
  return {
    "@context": CONTEXT,
    "@type": "MobileApplication",
    name: "یه بیت",
    operatingSystem: "iOS",
    applicationCategory: "GameApplication",
    inLanguage: "fa",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    ...(link ? { installUrl: link, downloadUrl: link } : {}),
  };
}

export const faqJsonLd = (items: readonly Faq[]) => ({
  "@context": CONTEXT,
  "@type": "FAQPage",
  mainEntity: items.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});
