import { readData } from "../data";
import type { Library, LibraryPoet } from "./types";

/** The poets that have a picture in public/poets (made from design/poets by design/canvas/shoot_site.py); the rest get a coloured circle. */
export const POET_PICTURES: ReadonlySet<string> = new Set(["hafez", "saadi", "moulavi", "ferdousi", "khayyam", "attar", "nezami", "roodaki", "babataher", "parvin", "shahriar"]);

export const libraryPoets = (): LibraryPoet[] => readData<Library>("library.json").poets;
export const poetBySlug = (slug: string): LibraryPoet | undefined => libraryPoets().find((p) => p.slug === slug);
