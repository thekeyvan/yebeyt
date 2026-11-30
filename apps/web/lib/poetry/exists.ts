// Which addresses surely have nothing, decided from the bundled data alone (no network). The proxy answers those with the site's real 404 page:
// a notFound() thrown by a page is drawn by the browser after it loads (the server sends an empty shell), so the page never gets to throw it for these.
import { isReserved, isValidPath } from "./reserved";
import { poetBySlug } from "./catalog";
import { bundledStatus } from "./source";

/** Pages with nothing below them (the poets' pictures in public/poets are the one exception), and the English site's three pages. */
const LEAVES = ["privacy", "terms", "support", "poets"];
const ENGLISH = /^\/en(\/(privacy|terms|support))?$/;

/** What may sit below a reserved first segment. Everything not named here (`c`, `i`, `g`, `fal`, `games`, files in public/) answers for itself. */
function reservedMayExist(first: string, path: string): boolean {
  if (first === "en") return ENGLISH.test(path);
  if (LEAVES.includes(first)) return path === `/${first}` || (first === "poets" && /^\/poets\/[\w-]+\.webp$/.test(path));
  return true;
}

/** False when the address is sure to have nothing; true when something may be there (a page, or a poem the page must ask ganjoor-data about). */
export function mayExist(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  const first = path.split("/")[1];
  if (!first) return true;
  if (isReserved(first)) return reservedMayExist(first, path);
  if (!isValidPath(path) || !poetBySlug(first)) return false;
  return bundledStatus(path) !== "missing";
}
