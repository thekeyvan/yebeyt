import { PhoneShot } from "../site/PhoneShot";
import { AppCta } from "./AppCta";

/** «فال‌هات رو نگه دار»: shown on a phone after a fal (SiteFalM). */
export function HistoryCard({ storeId }: { storeId: string }) {
  return (
    <section className="s-fal-history" aria-labelledby="history-h">
      <div className="s-card">
        <PhoneShot name="FalHistory" className="s-fal-history-phone" sizes="110px" />
        <div>
          <h2 id="history-h">فال‌هات رو نگه دار</h2>
          <p>توی اپ فال‌هات می‌مونه و با یه دوست هم فال می‌گیری.</p>
          <AppCta storeId={storeId} small />
        </div>
      </div>
    </section>
  );
}
