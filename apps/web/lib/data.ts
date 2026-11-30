import { readFileSync } from "node:fs";
import { join } from "node:path";

const cache = new Map<string, unknown>();

/** One of the bundled poetry files (apps/web/data, copied from the iOS app's Resources/Data by scripts/copy-data.mjs). Read on the server only, once. */
export function readData<T>(name: string): T {
  if (!cache.has(name)) cache.set(name, JSON.parse(readFileSync(join(process.cwd(), "data", name), "utf8")));
  return cache.get(name) as T;
}
