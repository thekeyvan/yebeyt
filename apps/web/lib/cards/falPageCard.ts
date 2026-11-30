import { COLORS, drawLogo, drawNabat, drawSparkle, FONTS, newCard, night, panel, roundRect } from "./canvas";

/** The 1200×630 picture of the /fal page itself: «فال حافظ», its line, the divan with the candy stick, the logo. */
export async function falPageCardPng(): Promise<Buffer> {
  const card = newCard(1200, 630);
  const { ctx } = card;
  night(card);
  ctx.fillStyle = COLORS.white;
  ctx.textAlign = "right";
  ctx.font = `150px ${FONTS.title}`;
  ctx.fillText("فال حافظ", 1100, 270);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = `500 36px ${FONTS.ui}`;
  ctx.fillText("نیت کن، دیوان رو نگه دار،", 1100, 360);
  ctx.fillText("غزلت باز می‌شه.", 1100, 415);

  ctx.save();
  ctx.translate(250, 300);
  ctx.rotate((-6 * Math.PI) / 180);
  panel(ctx, -130, -160, 260, 320, 22, COLORS.white);
  ctx.fillStyle = COLORS.lapis;
  roundRect(ctx, -120, -150, 240, 300, 16);
  ctx.fill();
  ctx.fillStyle = COLORS.white;
  roundRect(ctx, -80, -35, 160, 70, 16);
  ctx.fill();
  ctx.fillStyle = COLORS.lapis;
  ctx.textAlign = "center";
  ctx.font = `46px ${FONTS.title}`;
  ctx.fillText("دیوان", 0, 18);
  ctx.restore();
  drawNabat(ctx, 330, 130, 190);
  drawSparkle(ctx, 80, 130, 36, COLORS.amber);
  drawSparkle(ctx, 440, 470, 26, COLORS.magenta);
  drawLogo(ctx, 1100, 570, 56);
  return card.png();
}
