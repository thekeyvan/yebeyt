import type { SKRSContext2D } from "@napi-rs/canvas";
import { Path2D } from "@napi-rs/canvas";
import { COLORS } from "./canvas";

/** Five of the nine game stickers (design/canvas/gameicons.py): the circle's colour, the glyph's, and the strokes of the glyph on a 24-unit square. */
const ICONS = {
  daily: { bg: "#2F35F5", fg: COLORS.white, paths: ["M7 5.5h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z", "M8.5 3.5v4M15.5 3.5v4"] },
  poet: { bg: COLORS.amber, fg: COLORS.ink, paths: ["M14.6 10a4.1 4.1 0 1 1-8.2 0 4.1 4.1 0 0 1 8.2 0z", "M3.2 21c1.2-4 4-6 7.3-6s6.1 2 7.3 6"] },
  misra: { bg: COLORS.green, fg: COLORS.ink, paths: ["M20 7.5H6", "M20 13h-9", "M9 18.5H3.8M6.3 16l-2.5 2.5L6.3 21"] },
  listen: { bg: COLORS.ink, fg: COLORS.white, paths: ["M4.2 15v-3a7.8 7.8 0 0 1 15.6 0v3", "M3 14h4.6v6.6H3zM16.4 14H21v6.6h-4.6z"] },
  mosh: { bg: COLORS.fire, fg: COLORS.white, paths: ["M4 4.5h9.5a2 2 0 0 1 2 2v4.3a2 2 0 0 1-2 2H8.3l-3.1 2.7v-2.7H4a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z", "M11 11.6h9a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-.6v2.7l-3.1-2.7H11a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z"] },
} as const;

export type IconName = keyof typeof ICONS;

/** A game's sticker: a coloured circle with a white border and its glyph, centred at (cx, cy) with radius r. */
export function drawGameIcon(ctx: SKRSContext2D, name: IconName, cx: number, cy: number, r: number): void {
  const { bg, fg, paths } = ICONS[name];
  ctx.save();
  ctx.shadowColor = "rgba(20,17,43,0.28)";
  ctx.shadowBlur = r * 0.3;
  ctx.shadowOffsetY = r * 0.1;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = r * 0.09;
  ctx.strokeStyle = COLORS.white;
  ctx.stroke();
  const scale = (r * 1.1) / 24;
  ctx.translate(cx - 12 * scale, cy - 12 * scale);
  ctx.scale(scale, scale);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const d of paths) ctx.stroke(new Path2D(d));
  ctx.restore();
}
