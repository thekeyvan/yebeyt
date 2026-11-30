import { HomePage } from "../../components/home/HomePage";
import { SEO_DESCRIPTION, SEO_TITLE } from "../../lib/home/copy";
import { docMetadata } from "../../lib/site";

/** Rendered per request, so the couplet and the date are never yesterday's; the data is cached in memory, so this is cheap. */
export const dynamic = "force-dynamic";

export const metadata = docMetadata("fa", "", SEO_TITLE, SEO_DESCRIPTION);

export default function Home() {
  return <HomePage />;
}
