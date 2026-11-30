import { notFound } from "next/navigation";
import { PoemPage } from "../../../../components/poetry/PoemPage";
import { SectionPage } from "../../../../components/poetry/SectionPage";
import { getEntry } from "../../../../lib/poetry/pages";
import { isReserved } from "../../../../lib/poetry/reserved";
import { poemMetadata, sectionMetadata } from "../../../../lib/poetry/seo";
import { bundledPaths } from "../../../../lib/poetry/source";

type Params = Promise<{ poet: string; path: string[] }>;

/** The poems and sections of the bundled books are built; every other one is rendered on its first visit and kept (no network at build). */
export const dynamicParams = true;
export const revalidate = false;

export function generateStaticParams() {
  const { sections, poems } = bundledPaths();
  return [...sections, ...poems].map((path) => {
    const [, poet, ...rest] = path.split("/");
    return { poet: poet!, path: rest };
  });
}

async function entry(params: Params) {
  const { poet, path } = await params;
  const found = isReserved(poet) ? null : await getEntry(`/${[poet, ...path].join("/")}`);
  if (!found) notFound();
  return found;
}

export async function generateMetadata({ params }: { params: Params }) {
  const found = await entry(params);
  return found.kind === "poem" ? poemMetadata(found) : sectionMetadata(found);
}

export default async function PoemOrSection({ params }: { params: Promise<{ poet: string; path: string[] }> }) {
  const found = await entry(params);
  return found.kind === "poem" ? <PoemPage view={found} /> : <SectionPage view={found} />;
}
