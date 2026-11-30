import { PoetPage } from "../../../components/poetry/PoetPage";
import { allPoets } from "../../../lib/poetry/catalog";
import { getPoet } from "../../../lib/poetry/pages";
import { poetMetadata } from "../../../lib/poetry/seo";

type Params = Promise<{ poet: string }>;

/**
 * Every poet is built once and the page is kept (the data never changes between deploys). Any other address is not rendered at all:
 * Next answers it with the site's 404 page (app/global-not-found.tsx), whole, which a `notFound()` thrown here would not be.
 */
export const dynamicParams = false;

export const generateStaticParams = () => allPoets().map(({ slug }) => ({ poet: slug }));

export async function generateMetadata({ params }: { params: Params }) {
  return poetMetadata(getPoet((await params).poet)!);
}

export default async function Poet({ params }: { params: Params }) {
  return <PoetPage view={getPoet((await params).poet)!} />;
}
