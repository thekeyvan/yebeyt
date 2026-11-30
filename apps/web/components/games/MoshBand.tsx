import { webApp } from "../../lib/home/games";
import { PhoneShot } from "../site/PhoneShot";
import { StoreButton } from "../site/StoreButton";
import { WebButton } from "../site/WebButton";

/** «مشاعره با دوستات»: the home's «با دوستات» card lands here (`#mosh`). */
export function MoshBand({ storeId }: { storeId: string }) {
  return (
    <section id="mosh" className="s-section s-wrap s-mosh-wrap" aria-labelledby="mosh-h">
      <div className="s-mosh">
        <div className="s-mosh-text">
          <h2 id="mosh-h">مشاعره با دوستات</h2>
          <p>نوبتی بیت بگو، با حرف آخر بیت دوستت. توی پیام‌ها چالش بفرست و ببین کی بیشتر بلده.</p>
          <div className="s-buttons">
            <StoreButton storeId={storeId} />
            <WebButton href={webApp("/games/lobby?game=mosh")}>روی وب</WebButton>
          </div>
        </div>
        <PhoneShot name="PlayMosh" className="s-mosh-phone" sizes="200px" />
      </div>
    </section>
  );
}
