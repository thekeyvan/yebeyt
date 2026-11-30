import { WEBAPP_URL } from "../../lib/config";
import { GameIcon } from "../site/GameIcon";
import { PhoneShot } from "../site/PhoneShot";
import { SoonLine } from "../site/SoonLine";
import { StoreButton } from "../site/StoreButton";
import { WebButton } from "../site/WebButton";

const Sparkle = ({ className, color }: { className: string; color: string }) => (
  <svg className={`s-sparkle ${className}`} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round">
    <path d="M12 3v6M12 15v6M3 12h6M15 12h6" />
  </svg>
);

export function Hero({ storeId }: { storeId: string }) {
  return (
    <section className="s-hero s-wrap">
      <div className="s-hero-text">
        <span className="s-kicker">شعر فارسی، به زبون امروز</span>
        <h1>
          هر بیت،
          <br />
          <span>یه بازی.</span>
        </h1>
        <p className="s-lead">دیوان حافظ و سعدی و مولانا توی جیبت، با معنی و خوانش. هر روز یه بیت، فال حافظ، نُه تا بازی با شعر و مشاعره با دوستات.</p>
        <div className="s-buttons">
          <StoreButton storeId={storeId} />
          <WebButton href={WEBAPP_URL}>روی وب بازی کن</WebButton>
        </div>
        <SoonLine storeId={storeId} />
      </div>
      <div className="s-stage" aria-hidden="true">
        <PhoneShot name="FalResult" className="s-stage-right" sizes="(max-width: 767px) 38vw, 240px" eager />
        <PhoneShot name="GamesE" className="s-stage-left" sizes="(max-width: 767px) 38vw, 240px" eager />
        <PhoneShot name="Calm" className="s-stage-main" sizes="(max-width: 767px) 44vw, 270px" hero />
        <GameIcon game="jigsaw" className="s-stage-icon1" />
        <GameIcon game="mosh" className="s-stage-icon2" />
        <Sparkle className="s-sp1" color="#FFB703" />
        <Sparkle className="s-sp2" color="#FF3D8B" />
        <Sparkle className="s-sp3" color="#2F35F5" />
      </div>
    </section>
  );
}
