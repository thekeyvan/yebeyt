/** A small least-recently-used cache of finished pictures, so a repeated request is not drawn again. One per kind of card, keyed by a number or a string. */
export function pictureCache(size = 64) {
  const pictures = new Map<number | string, Buffer>();
  return async (n: number | string, draw: () => Promise<Buffer>): Promise<Buffer> => {
    const kept = pictures.get(n);
    if (kept) {
      pictures.delete(n);
      pictures.set(n, kept);
      return kept;
    }
    const fresh = await draw();
    pictures.set(n, fresh);
    if (pictures.size > size) pictures.delete(pictures.keys().next().value!);
    return fresh;
  };
}
