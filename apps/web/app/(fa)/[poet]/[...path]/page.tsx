import { notFound } from "next/navigation";
import { PoemPage } from "../../../../components/poetry/PoemPage";
import { SectionPage } from "../../../../components/poetry/SectionPage";
import { getEntry } from "../../../../lib/poetry/pages";
import { isReserved } from "../../../../lib/poetry/reserved";
import { NOT_FOUND_METADATA, poemMetadata, sectionMetadata } from "../../../../lib/poetry/seo";
import { bundledPaths } from "../../../../lib/poetry/source";

type Params = Promise<{ poet: string; path: string[] }>;

/** The poems and sections of the bundled books are built; every other one is rendered on its first visit, and the last 500 are kept in memory (no network at build). */
export const dynamicParams = true;

export function generateStaticParams() {
  const { sections, poems } = bundledPaths();
  return [...sections, ...poems].map((path) => {
    const [, poet, ...rest] = path.split("/");
    return { poet: poet!, path: rest };
  });
}

async function find(params: Params) {
  const { poet, path } = await params;
  return isReserved(poet) ? null : getEntry(`/${[poet, ...path].join("/")}`);
}

/** A missing path is the page's own `notFound()`; here the metadata just stays out of the way (a throw in it would turn the 404 into an empty shell). */
export async function generateMetadata({ params }: { params: Params }) {
  const found = await find(params);
  if (!found) return NOT_FOUND_METADATA;
  return found.kind === "poem" ? poemMetadata(found) : sectionMetadata(found);
}

export default async function PoemOrSection({ params }: { params: Promise<{ poet: string; path: string[] }> }) {
  const found = await find(params);
  if (!found) notFound();
  return found.kind === "poem" ? <PoemPage view={found} /> : <SectionPage view={found} />;
}
