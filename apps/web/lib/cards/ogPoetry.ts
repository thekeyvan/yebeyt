// The sharing pictures of a poet, a poem and a section (1200×630), in the fal card's style. Each is kept in memory by its address.
import { loadImage } from "@napi-rs/canvas";
import { join } from "node:path";
import { persianNumber } from "../persian";
import { POET_PICTURES } from "../home/poets";
import type { PoemView, PoetView, SectionView } from "../poetry/pages";
import { shortTitle } from "../poetry/text";
import { pictureCache } from "./cache";
import { COLORS, drawLogo, drawNabat, FONTS, fitSize, newCard, night, panel, wrap } from "./canvas";
import { drawCouplet } from "./couplet";

/** The room beside the poet's circle, and what the header of the white card may take (it stops short of the candy stick). */
export const NAME_WIDTH = 620;
export const HEADER_WIDTH = 880;

const pictures = pictureCache(256);

/** The card's colour names are the library's («lapis», «fire», …). */
const colorOf = (name: string): string => (COLORS as Record<string, string>)[name] ?? COLORS.lapis;

/** «دیوان حافظ»: the poet's picture or a coloured circle with the first letter, the name, the tag and the line. */
export const poetCardPng = (view: PoetView): Promise<Buffer> => pictures(`poet:${view.poet.slug}`, () => drawPoet(view));
/** The first couplet of a poem on the white card, under «غزل ۳ حافظ». */
export const poemCardPng = (view: PoemView): Promise<Buffer> => pictures(`poem:${view.poem.path}`, () => drawPoem(view));
/** A section: its title on the white card, the poet's name and how many poems it has. */
export const sectionCardPng = (view: SectionView): Promise<Buffer> => pictures(`section:${view.path}`, () => drawSection(view));

async function drawPoet({ poet, lib, color }: PoetView): Promise<Buffer> {
  const card = newCard(1200, 630);
  const { ctx } = card;
  night(card);
  const cx = 260;
  const cy = 300;
  const r = 170;
  ctx.save();
  ctx.shadowColor = "rgba(20,17,43,0.4)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = colorOf(color);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (POET_PICTURES.has(poet.slug)) {
    const face = await loadImage(join(process.cwd(), "public", "poets", `${poet.slug}.webp`));
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(face, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = COLORS.white;
    ctx.textAlign = "center";
    ctx.font = `200px ${FONTS.title}`;
    ctx.fillText(poet.nickname.charAt(0), cx, cy + 70);
  }
  ctx.lineWidth = 14;
  ctx.strokeStyle = COLORS.white;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = COLORS.white;
  ctx.textAlign = "right";
  ctx.font = `${fitSize(ctx, FONTS.title, [poet.nickname], NAME_WIDTH, 170, 70)}px ${FONTS.title}`;
  ctx.fillText(poet.nickname, 1100, 300);
  if (lib?.tag) {
    ctx.fillStyle = COLORS.amber;
    ctx.font = `800 44px ${FONTS.ui}`;
    ctx.fillText(lib.tag, 1100, 375);
  }
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  const line = `دیوان ${poet.nickname} · یه بیت`;
  ctx.font = `500 ${fitSize(ctx, FONTS.ui, [line], NAME_WIDTH, 38, 20, "500")}px ${FONTS.ui}`;
  ctx.fillText(line, 1100, 460);
  drawLogo(ctx, 1100, 570, 56);
  return card.png();
}

/** The white card, its candy stick, the header line and the logo with the address, shared by the poem and the section. */
function whiteCard(header: string) {
  const card = newCard(1200, 630);
  const { ctx } = card;
  night(card);
  panel(ctx, 60, 70, 1080, 410, 44);
  drawNabat(ctx, 96, 34, 110);
  ctx.fillStyle = COLORS.lapis;
  ctx.textAlign = "right";
  ctx.font = `800 30px ${FONTS.ui}`;
  // Shrinks to 22px at the most; a title still too wide then ends with «…» at a word.
  const size = Math.max(fitSize(ctx, FONTS.ui, [header], HEADER_WIDTH, 30, 22, "800"), 22);
  const font = `800 ${size}px ${FONTS.ui}`;
  ctx.fillText(wrap(ctx, font, header, HEADER_WIDTH, 1)[0]!, 1100, 130);
  ctx.fillStyle = COLORS.white;
  ctx.textAlign = "left";
  ctx.direction = "ltr";
  ctx.font = `700 30px ${FONTS.ui}`;
  ctx.fillText("yebeyt.com", 70, 565);
  ctx.direction = "rtl";
  drawLogo(ctx, 1130, 570, 56);
  return card;
}

async function drawPoem({ poem, poet }: PoemView): Promise<Buffer> {
  const card = whiteCard(`${shortTitle(poem.title)} ${poet.nickname}`);
  drawCouplet(card, poem.couplets[0] ?? { m1: poem.title, m2: "" }, 600, 305, 940, 60, 28, 300);
  return card.png();
}

async function drawSection({ title, poet, count, unit }: SectionView): Promise<Buffer> {
  const card = whiteCard(`از ${poet.nickname}`);
  const { ctx } = card;
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = "center";
  ctx.font = `${fitSize(ctx, FONTS.title, [title], 940, 110, 40)}px ${FONTS.title}`;
  ctx.fillText(title, 600, 290);
  if (count) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 40px ${FONTS.ui}`;
    ctx.fillText(`${persianNumber(count)} ${unit} با متن کامل`, 600, 380);
  }
  return card.png();
}
