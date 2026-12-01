import { Fragment } from "react";
import { webApp } from "../../lib/home/games";
import type { TodayPuzzle } from "../../lib/games/today";
import { persianNumber } from "../../lib/persian";
import { GameIcon } from "../site/GameIcon";
import { PhoneShot } from "../site/PhoneShot";
import { WebButton } from "../site/WebButton";

/** Today's puzzle (the lapis card of SiteGames): the web app's hemistich with the hidden word as empty slots. The answer is never in the page. */
export function DailyCard({ puzzle }: { puzzle: TodayPuzzle }) {
  return (
    <section className="s-daily" aria-labelledby="daily-h">
      <GameIcon game="daily" className="s-daily-icon" />
      <div className="s-daily-body">
        <span className="s-daily-chip">{puzzle.chip}</span>
        <h2 id="daily-h">کلمه‌ی گمشده</h2>
        <p className="s-daily-poem">
          {puzzle.pieces.map((piece, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              {"slots" in piece ? (
                <span className="s-slots" role="img" aria-label={`جای یه کلمه‌ی ${persianNumber(piece.slots)} حرفی`}>
                  {Array.from({ length: piece.slots }, (_, n) => (
                    <i key={n} />
                  ))}
                </span>
              ) : (
                <span>{piece.text}</span>
              )}
            </Fragment>
          ))}
        </p>
        <div>
          <WebButton href={webApp("/games/daily")} tone="white">
            همین‌جا حلش کن
          </WebButton>
        </div>
      </div>
      <PhoneShot name="PlayDaily" className="s-daily-phone" sizes="230px" />
    </section>
  );
}
