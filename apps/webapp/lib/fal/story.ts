import { colors } from "../tokens";
import { storySize, type Canvas2D } from "../me/storyCard";

/**
 * The picture of the fal's story (Fal/FalStoryCard.swift): night lapis, «فال من از حافظ», the couplet, the first sentence of what Hafez says (left out when there
 * is no reading) and yebeyt.com, 1080×1920 (the 360×640 card of the phone at three times). It carries no name and no wish.
 */
const POINTS = { width: 360, height: 640 };
const night = "#1C20B8";
const TITLE = '28px "yebeyt-title"';
const POEM = '19px "yebeyt-poem"';
const SENTENCE = '16px "yebeyt-ui"';
const FOOTER = '700 16px "yebeyt-ui"';

export const falStoryFonts = [TITLE, POEM, SENTENCE, FOOTER];

function wrap(ctx: Canvas2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line === "" ? word : `${line} ${word}`;
    if (line !== "" && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  return line === "" ? lines : [...lines, line];
}

function dots(ctx: Canvas2D): void {
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, POINTS.width, POINTS.height);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  for (let column = 0; column < Math.ceil(POINTS.width / 18); column++) {
    for (let row = 0; row < Math.ceil(POINTS.height / 18); row++) {
      ctx.beginPath();
      ctx.arc((column + 0.5) * 18, (row + 0.5) * 18, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The stick of candy, drawn small: a white sticker with a few amber squares on a brown stick. */
function nabat(ctx: Canvas2D, x: number, y: number, height: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-14 * Math.PI) / 180);
  ctx.fillStyle = colors.white;
  ctx.beginPath();
  ctx.roundRect(0, 0, 56, height, 26);
  ctx.fill();
  ctx.fillStyle = "#B9803A";
  ctx.fillRect(25, 5, 5, height - 10);
  const palette = ["#FFD36B", "#F7B731", "#FFE49A", "#E89B0B", "#FFC94A"];
  for (let row = 0, top = 16; top < height - 20; row++, top += 11) {
    for (let bit = 0; bit < 3; bit++) {
      ctx.fillStyle = palette[(row + bit * 2) % palette.length]!;
      ctx.save();
      ctx.translate(16 + bit * 9 + (row % 2) * 3, top + 6);
      ctx.rotate(((20 + ((row * 17 + bit * 23) % 50)) * Math.PI) / 180);
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Draws the card on a canvas that is `storySize` wide. */
export function drawFalStoryCard(ctx: Canvas2D, couplet: { m1: string; m2: string }, sentence: string | undefined): void {
  ctx.save();
  ctx.scale(storySize.scale, storySize.scale);
  dots(ctx);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.direction = "rtl";
  const centre = POINTS.width / 2;

  ctx.fillStyle = colors.white;
  ctx.font = TITLE;
  ctx.fillText("فال من از حافظ", centre, 72);

  const lines = couplet.m2 ? [couplet.m1, couplet.m2] : [couplet.m1];
  const cardTop = 132;
  const cardHeight = 40 + lines.length * 34;
  ctx.shadowColor = "rgba(20,17,43,0.18)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = colors.white;
  ctx.beginPath();
  ctx.roundRect(28, cardTop, POINTS.width - 56, cardHeight, 24);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = colors.ink;
  ctx.font = POEM;
  lines.forEach((line, index) => ctx.fillText(line, centre, cardTop + 20 + 17 + index * 34));

  if (sentence) {
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = SENTENCE;
    wrap(ctx, sentence, POINTS.width - 80)
      .slice(0, 4)
      .forEach((line, index) => ctx.fillText(line, centre, cardTop + cardHeight + 32 + index * 26));
  }
  nabat(ctx, 28, 82, 110);

  ctx.font = FOOTER;
  ctx.fillStyle = colors.white;
  ctx.fillText("yebeyt.com · یه بیت", centre, POINTS.height - 54);
  ctx.restore();
}

/** What drawing the picture asks of the browser: loading a font, and a canvas (a test gives its own). */
export type FalStoryEnvironment = {
  loadFont: (font: string) => Promise<unknown>;
  makeCanvas: () => Pick<HTMLCanvasElement, "width" | "height" | "getContext" | "toBlob">;
};

const browser: FalStoryEnvironment = { loadFont: (font) => document.fonts.load(font), makeCanvas: () => document.createElement("canvas") };

/** The card as a PNG: the fonts are loaded first, or the canvas would draw in a fallback. */
export async function falStoryImage(couplet: { m1: string; m2: string }, sentence: string | undefined, { loadFont, makeCanvas } = browser): Promise<Blob> {
  await Promise.all(falStoryFonts.map(loadFont));
  const canvas = makeCanvas();
  canvas.width = storySize.width;
  canvas.height = storySize.height;
  drawFalStoryCard(canvas.getContext("2d")!, couplet, sentence);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/png"));
}
