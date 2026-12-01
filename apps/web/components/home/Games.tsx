import { GAMES, webApp } from "../../lib/home/games";
import { GameIcon } from "../site/GameIcon";
import { GlobeIcon } from "../site/icons";
import { StoreButton } from "../site/StoreButton";
import { WebButton } from "../site/WebButton";
import { SectionHead } from "./SectionHead";

export function Games({ storeId }: { storeId: string }) {
  return (
    <section className="s-section s-wrap" aria-labelledby="games-title">
      <SectionHead id="games-title" title="بازی با شعر" sub="همه روی وب هم هست؛ برای امتیاز و رده‌بندی وارد شو" link={{ href: "/games", label: "همه‌ی بازی‌ها" }} />
      <div className="s-games">
        {GAMES.map(({ key, name, line, path }) => (
          <a key={key} className="s-card s-game" href={webApp(path)} data-umami-event="web-play">
            <GameIcon game={key} />
            <span className="s-game-text">
              <b>{name}</b>
              <span>{line}</span>
            </span>
            <span className="s-game-play">
              <GlobeIcon />
              روی وب بازی کن
            </span>
          </a>
        ))}
        <div className="s-game-dark">
          <b>امتیاز، رده‌بندی و بازی با دوست</b>
          <p>با اپل یا گوگل وارد شو؛ روی وب و اپ یکیه.</p>
          {storeId ? <StoreButton storeId={storeId} dark={false} small /> : <WebButton href={webApp("/games")} tone="white" small>روی وب، با حساب</WebButton>}
        </div>
      </div>
    </section>
  );
}
