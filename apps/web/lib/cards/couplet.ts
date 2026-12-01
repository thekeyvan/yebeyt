import { COLORS, FONTS, fitSize, wrap, type Card } from "./canvas";

/**
 * The two hemistichs of a couplet, centred at (`cx`, `cy`), the largest size that fits `maxWidth`. A hemistich too long even at `minSize` is not cut:
 * it is broken into lines at word boundaries, and the size shrinks until all the lines fit `maxHeight`.
 */
export function drawCouplet(card: Card, entry: { m1: string; m2: string }, cx: number, cy: number, maxWidth: number, maxSize: number, minSize: number, maxHeight = Infinity): void {
  const { ctx } = card;
  const hemistichs = entry.m2 ? [entry.m1, entry.m2] : [entry.m1];
  let size = fitSize(ctx, FONTS.poem, hemistichs, maxWidth, maxSize, minSize);
  let lines = hemistichs;
  let gap = size * 1.75;
  if (size < minSize) {
    for (size = minSize; ; size -= 2) {
      lines = hemistichs.flatMap((h) => wrap(ctx, `${size}px ${FONTS.poem}`, h, maxWidth, 99));
      gap = size * 1.5;
      if (lines.length * gap <= maxHeight || size <= 14) break;
    }
  }
  ctx.fillStyle = COLORS.ink;
  ctx.font = `${size}px ${FONTS.poem}`;
  ctx.textAlign = "center";
  lines.forEach((line, i) => ctx.fillText(line, cx, cy - ((lines.length - 1) * gap) / 2 + i * gap + size * 0.3));
}
