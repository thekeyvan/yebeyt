// What the share cards are drawn with: @napi-rs/canvas (Skia and HarfBuzz, which join Persian letters and keep the ZWNJ; next/og lays Persian out backwards).
// Server only. The fonts are the TTFs of assets/fonts, copied to data/fonts by scripts/copy-data.mjs, and registered once.
import { createCanvas, GlobalFonts, type SKRSContext2D } from "@napi-rs/canvas";
import { join } from "node:path";
import { NABAT_BOX, NABAT_CRYSTALS, NABAT_STICK } from "../fal/nabat";

export const COLORS = { night: "#1C20B8", lapis: "#2F35F5", fire: "#FF4D24", amber: "#FFB703", magenta: "#FF3D8B", green: "#6CCB3A", ink: "#14112B", tint: "#FFF6DC", muted: "#4A4660", white: "#FFFFFF" } as const;
export const FONTS = { title: "YbTitle", poem: "YbPoem", ui: "YbUi" } as const;

let registered = false;
function registerFonts(): void {
  if (registered) return;
  const dir = join(process.cwd(), "data", "fonts");
  GlobalFonts.registerFromPath(join(dir, "Lalezar-Regular.ttf"), FONTS.title);
  GlobalFonts.registerFromPath(join(dir, "Parastoo-Bold.ttf"), FONTS.poem);
  GlobalFonts.registerFromPath(join(dir, "Vazirmatn.ttf"), FONTS.ui);
  registered = true;
}

export type Card = { ctx: SKRSContext2D; width: number; height: number; png: () => Promise<Buffer> };

/** A blank card of this size, with the fonts ready and text running right to left. */
export function newCard(width: number, height: number): Card {
  registerFonts();
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  return { ctx, width, height, png: () => canvas.encode("png") };
}

export function roundRect(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** The night background of the fal with its dot pattern. */
export function night({ ctx, width, height }: Card): void {
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  for (let y = 9; y < height; y += 18) {
    for (let x = 9; x < width; x += 18) {
      ctx.beginPath();
      ctx.arc(x, y, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A white sticker panel: a soft shadow under a rounded white rectangle. */
export function panel(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number, fill: string = COLORS.white): void {
  ctx.save();
  ctx.shadowColor = "rgba(20,17,43,0.28)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
}

/** The width of a text in this font (the font is set first). */
export function widthOf(ctx: SKRSContext2D, font: string, text: string): number {
  ctx.font = font;
  return ctx.measureText(text).width;
}

/**
 * The largest size (from `max` down to `min`, in steps of 2) at which every line fits `maxWidth`. A hemistich is never cut: when even `min` is too wide
 * the size keeps shrinking by 1 until it fits.
 */
export function fitSize(ctx: SKRSContext2D, family: string, lines: readonly string[], maxWidth: number, max: number, min: number, weight = ""): number {
  let size = max;
  const fits = (s: number) => lines.every((line) => widthOf(ctx, `${weight} ${s}px ${family}`.trim(), line) <= maxWidth);
  while (size > min && !fits(size)) size -= 2;
  while (size > 8 && !fits(size)) size -= 1;
  return size;
}

/** `text` broken into lines no wider than `maxWidth` at this font, at the most `maxLines`; a text that does not fit ends with «…». */
export function wrap(ctx: SKRSContext2D, font: string, text: string, maxWidth: number, maxLines: number): string[] {
  ctx.font = font;
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i]!;
    if (!line || ctx.measureText(next).width <= maxWidth) {
      line = next;
      continue;
    }
    if (lines.length === maxLines - 1) {
      line = `${line} ${words.slice(i).join(" ")}`;
      break;
    }
    lines.push(line);
    line = words[i]!;
  }
  lines.push(line);
  const last = lines.length - 1;
  if (lines.length === maxLines && ctx.measureText(lines[last]!).width > maxWidth) {
    let cut = lines[last]!.split(" ");
    while (cut.length > 1 && ctx.measureText(`${cut.join(" ")}…`).width > maxWidth) cut = cut.slice(0, -1);
    lines[last] = `${cut.join(" ")}…`;
  }
  return lines;
}

/** The candy stick, standing in a white rounded sticker; `height` is the sticker's. */
export function drawNabat(ctx: SKRSContext2D, x: number, y: number, height: number): void {
  const scale = height / 64;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  panel(ctx, 0, 0, 44, 64, 20);
  ctx.translate(-NABAT_BOX.x + 4, 0);
  ctx.fillStyle = NABAT_STICK.fill;
  roundRect(ctx, NABAT_STICK.x, NABAT_STICK.y + 2, NABAT_STICK.width, NABAT_STICK.height, 2);
  ctx.fill();
  for (const [cx, cy, size, turn, fill] of NABAT_CRYSTALS) {
    ctx.save();
    ctx.translate(cx + size / 2, cy + 2 + size / 2);
    ctx.rotate((turn * Math.PI) / 180);
    ctx.fillStyle = fill;
    roundRect(ctx, -size / 2, -size / 2, size, size, 3);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** The logo: two stickers and «یه بیت», its right edge at `right`. */
export function drawLogo(ctx: SKRSContext2D, right: number, baseline: number, size: number, color: string = COLORS.white): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = "right";
  ctx.font = `${size}px ${FONTS.title}`;
  const textWidth = ctx.measureText("یه بیت").width;
  ctx.fillText("یه بیت", right, baseline);
  const s = size * 0.5;
  const x = right - textWidth - s * 2.3;
  const top = baseline - size * 0.72;
  for (const [dx, dy, fill, turn] of [[0, 0, COLORS.lapis, -8], [s * 0.85, s * 0.15, COLORS.fire, 8]] as const) {
    ctx.save();
    ctx.translate(x + dx + s / 2, top + dy + s / 2);
    ctx.rotate((turn * Math.PI) / 180);
    ctx.fillStyle = fill;
    roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.3);
    ctx.fill();
    ctx.lineWidth = s * 0.14;
    ctx.strokeStyle = COLORS.white;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** A small four-pointed sparkle (design/canvas/emptyart.py `sparkle`). */
export function drawSparkle(ctx: SKRSContext2D, cx: number, cy: number, size: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = size / 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy - size / 2);
  ctx.lineTo(cx, cy - size / 6);
  ctx.moveTo(cx, cy + size / 6);
  ctx.lineTo(cx, cy + size / 2);
  ctx.moveTo(cx - size / 2, cy);
  ctx.lineTo(cx - size / 6, cy);
  ctx.moveTo(cx + size / 6, cy);
  ctx.lineTo(cx + size / 2, cy);
  ctx.stroke();
  ctx.restore();
}
