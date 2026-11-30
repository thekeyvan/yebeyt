import { WEBAPP_URL } from "../../lib/config";
import { PhoneShot } from "../site/PhoneShot";
import { Qr } from "../site/Qr";
import { SoonLine } from "../site/SoonLine";
import { StoreButton } from "../site/StoreButton";
import { WebButton } from "../site/WebButton";

export function Download({ storeId }: { storeId: string }) {
  return (
    <section id="download" className="s-download s-wrap" aria-labelledby="download-title">
      <div className="s-download-card">
        <div className="s-download-text">
          <h2 id="download-title">یه بیت رو نصب کن</h2>
          <p>
            {storeId ? "روی آیفون از اپ‌استور. " : "اپ آیفون به‌زودی میاد. "}
            روی اندروید و کامپیوتر، همه‌چیز توی مرورگر هم هست؛ بدون نصب.
          </p>
          <div className="s-buttons">
            <StoreButton storeId={storeId} />
            <WebButton href={WEBAPP_URL}>روی وب بازی کن</WebButton>
          </div>
          <SoonLine storeId={storeId} />
        </div>
        <div className="s-download-qr">
          <Qr storeId={storeId} />
        </div>
        <PhoneShot name="Explore" className="s-download-phone" sizes="205px" />
      </div>
    </section>
  );
}
