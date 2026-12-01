// The sharing pictures of the home and of /games (1200×630), in the fal card's style: the night colour, the dots, the logo.
import { pictureCache } from "./cache";
import { COLORS, drawLogo, drawSparkle, FONTS, newCard, night, panel } from "./canvas";
import { drawGameIcon, type IconName } from "./gameIcons";

const kept = pictureCache(4);

/** The home: the logo, «هر بیت، یه بازی.» and its line, with the game stickers on a tilted white card. */
export const homeCardPng = (): Promise<Buffer> => kept("home", drawHome);
/** /games: «بازی با شعر» and the game stickers. */
export const gamesCardPng = (): Promise<Buffer> => kept("games", drawGames);

async function drawHome(): Promise<Buffer> {
  const card = newCard(1200, 630);
  const { ctx } = card;
  night(card);
  drawLogo(ctx, 1100, 150, 84);
  ctx.fillStyle = COLORS.white;
  ctx.textAlign = "right";
  ctx.font = `150px ${FONTS.title}`;
  ctx.fillText("هر بیت،", 1100, 330);
  ctx.fillText("یه بازی.", 1100, 480);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = `500 34px ${FONTS.ui}`;
  ctx.fillText("شعر فارسی، فال حافظ و بازی با شعر", 1100, 560);

  ctx.save();
  ctx.translate(290, 315);
  ctx.rotate((-6 * Math.PI) / 180);
  panel(ctx, -200, -230, 400, 460, 36, COLORS.white);
  const grid: [IconName, number, number][] = [["daily", -85, -120], ["poet", 85, -120], ["misra", -85, 30], ["listen", 85, 30]];
  for (const [name, x, y] of grid) drawGameIcon(ctx, name, x, y, 62);
  ctx.fillStyle = COLORS.lapis;
  ctx.textAlign = "center";
  ctx.font = `800 40px ${FONTS.ui}`;
  ctx.fillText("یه بیت", 0, 175);
  ctx.restore();
  drawSparkle(ctx, 80, 90, 40, COLORS.amber);
  drawSparkle(ctx, 520, 520, 30, COLORS.magenta);
  return card.png();
}

async function drawGames(): Promise<Buffer> {
  const card = newCard(1200, 630);
  const { ctx } = card;
  night(card);
  ctx.fillStyle = COLORS.white;
  ctx.textAlign = "right";
  ctx.font = `160px ${FONTS.title}`;
  ctx.fillText("بازی با شعر", 1100, 240);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = `500 38px ${FONTS.ui}`;
  ctx.fillText("نُه بازی با بیت‌های شاعرهای فارسی:", 1100, 330);
  ctx.fillText("تنها، یا نوبتی با دوستات.", 1100, 390);
  const names: IconName[] = ["daily", "poet", "misra", "listen", "mosh"];
  names.forEach((name, i) => drawGameIcon(ctx, name, 1100 - 66 - i * 165, 498, 66));
  drawSparkle(ctx, 110, 120, 44, COLORS.amber);
  drawSparkle(ctx, 190, 300, 28, COLORS.magenta);
  drawLogo(ctx, 330, 590, 52);
  return card.png();
}
