import { notFound } from "next/navigation";
import { PoetPage } from "../../../components/poetry/PoetPage";
import { allPoets } from "../../../lib/poetry/catalog";
import { getPoet } from "../../../lib/poetry/pages";
import { isReserved } from "../../../lib/poetry/reserved";
import { poetMetadata } from "../../../lib/poetry/seo";

/** Every poet is built once; the page is kept for good (the data never changes between deploys). */
export const dynamicParams = true;
export const revalidate = false;

export const generateStaticParams = () => allPoets().map(({ slug }) => ({ poet: slug }));

async function view(params: Promise<{ poet: string }>) {
  const { poet } = await params;
  const found = isReserved(poet) ? null : getPoet(poet);
  if (!found) notFound();
  return found;
}

export async function generateMetadata({ params }: { params: Promise<{ poet: string }> }) {
  return poetMetadata(await view(params));
}

export default async function Poet({ params }: { params: Promise<{ poet: string }> }) {
  return <PoetPage view={await view(params)} />;
}
