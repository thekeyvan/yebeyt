// Next's own page cache wrote every page it rendered on a first visit to disk and never deleted any. Crawlers asked for
// 140,000 poems in three days, which made tens of GB that Railway bills as memory. This keeps the last 500 in memory and writes nothing.
const MAX = 500;
const entries = new Map();

module.exports = class BoundedCache {
  static MAX = MAX;
  static entries = entries;

  async get(key) {
    const hit = entries.get(key);
    if (!hit) return null;
    entries.delete(key);
    entries.set(key, hit);
    return hit;
  }

  async set(key, data, ctx) {
    entries.delete(key);
    entries.set(key, { value: data, lastModified: Date.now(), tags: ctx?.tags ?? [] });
    while (entries.size > MAX) entries.delete(entries.keys().next().value);
  }

  async revalidateTag(tags) {
    const list = [tags].flat();
    for (const [key, entry] of entries) if (entry.tags.some((t) => list.includes(t))) entries.delete(key);
  }

  resetRequestCache() {}
};
