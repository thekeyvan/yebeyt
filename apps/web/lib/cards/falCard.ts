import { persianNumber } from "../persian";
import type { FalEntry } from "../fal/entry";
import { pictureCache } from "./cache";
import { COLORS, drawLogo, drawNabat, FONTS, fitSize, newCard, night, panel, wrap, type Card } from "./canvas";

const URL_TEXT = "yebeyt.com/fal";

/** The two hemistichs of a couplet, centred at (`cx`, `cy`), the largest size that fits `maxWidth`. */
function drawCouplet(card: Card, entry: Pick<FalEntry, "m1" | "m2">, cx: number, cy: number, maxWidth: number, maxSize: number, minSize: number): void {
  const { ctx } = card;
  const lines = entry.m2 ? [entry.m1, entry.m2] : [entry.m1];
  const size = fitSize(ctx, FONTS.poem, lines, maxWidth, maxSize, minSize);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `${size}px ${FONTS.poem}`;
  ctx.textAlign = "center";
  const gap = size * 1.75;
  lines.forEach((line, i) => ctx.fillText(line, cx, cy - ((lines.length - 1) * gap) / 2 + i * gap + size * 0.3));
}

const cards = pictureCache();
const stories = pictureCache();

export const falCardPng = (entry: FalEntry): Promise<Buffer> => cards(entry.n, () => drawCard(entry));
export const falStoryPng = (entry: FalEntry): Promise<Buffer> => stories(entry.n, () => drawStory(entry));

/** The 1200×630 card: «فال حافظ · غزل n», the first couplet in a white card with the candy stick, the logo and the address. */
async function drawCard(entry: FalEntry): Promise<Buffer> {
  const card = newCard(1200, 630);
  const { ctx } = card;
  night(card);
  panel(ctx, 60, 70, 1080, 410, 44);
  drawNabat(ctx, 96, 34, 110);
  ctx.fillStyle = COLORS.lapis;
  ctx.textAlign = "right";
  ctx.font = `800 30px ${FONTS.ui}`;
  ctx.fillText(`فال حافظ · غزل ${persianNumber(entry.n)}`, 1100, 130);
  drawCouplet(card, entry, 600, 305, 940, 60, 28);
  ctx.fillStyle = COLORS.white;
  ctx.textAlign = "left";
  ctx.direction = "ltr";
  ctx.font = `700 30px ${FONTS.ui}`;
  ctx.fillText(URL_TEXT, 70, 565);
  ctx.direction = "rtl";
  drawLogo(ctx, 1130, 570, 56);
  return card.png();
}

/** The 1080×1920 story: «فال تو», the couplet, «حافظ چی می‌گه؟» with the reading (six lines at most), the logo and the address. */
async function drawStory(entry: FalEntry): Promise<Buffer> {
  const card = newCard(1080, 1920);
  const { ctx } = card;
  night(card);
  ctx.fillStyle = COLORS.white;
  ctx.textAlign = "center";
  ctx.font = `150px ${FONTS.title}`;
  ctx.fillText("فال تو", 540, 270);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = `600 40px ${FONTS.ui}`;
  ctx.fillText(`فال حافظ · غزل ${persianNumber(entry.n)}`, 540, 350);

  const coupletTop = 500;
  panel(ctx, 70, coupletTop, 940, 460, 56);
  drawNabat(ctx, 110, coupletTop - 70, 150);
  drawCouplet(card, entry, 540, coupletTop + 235, 820, 68, 28);

  if (entry.reading) {
    const top = coupletTop + 510;
    const bodyFont = `500 42px ${FONTS.ui}`;
    const lines = wrap(ctx, bodyFont, entry.reading, 820, 6);
    const height = 150 + lines.length * 72;
    panel(ctx, 70, top, 940, height, 56, COLORS.tint);
    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.fire;
    ctx.font = `800 44px ${FONTS.ui}`;
    ctx.fillText("حافظ چی می‌گه؟", 990, top + 88);
    ctx.fillStyle = COLORS.ink;
    ctx.font = bodyFont;
    lines.forEach((line, i) => ctx.fillText(line, 990, top + 172 + i * 72));
  }

  drawLogo(ctx, 760, 1745, 96);
  ctx.fillStyle = COLORS.white;
  ctx.textAlign = "center";
  ctx.direction = "ltr";
  ctx.font = `700 44px ${FONTS.ui}`;
  ctx.fillText(URL_TEXT, 540, 1840);
  ctx.direction = "rtl";
  return card.png();
}
