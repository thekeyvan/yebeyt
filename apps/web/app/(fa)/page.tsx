import { HomePage } from "../../components/home/HomePage";
import { SEO_DESCRIPTION, SEO_TITLE } from "../../lib/home/copy";
import { docMetadata } from "../../lib/site";

/** Today's couplet changes at Tehran midnight; an hour is the longest the page can be late. */
export const revalidate = 3600;

export const metadata = docMetadata("fa", "", SEO_TITLE, SEO_DESCRIPTION);

export default function Home() {
  return <HomePage />;
}
