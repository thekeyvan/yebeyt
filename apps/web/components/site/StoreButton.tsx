import { APP_STORE_ID, appStoreLink } from "../../lib/config";
import { AppleIcon } from "./icons";

/** «دانلود از اپ‌استور»; renders nothing until the app has an App Store id. */
export function StoreButton({ storeId = APP_STORE_ID, dark = true, small = false }: { storeId?: string; dark?: boolean; small?: boolean }) {
  const href = appStoreLink(storeId);
  if (!href) return null;
  return (
    <a className={`s-btn s-store${dark ? "" : " s-store-light"}${small ? " s-btn-small" : ""}`} href={href} data-umami-event="store">
      <AppleIcon />
      <span className="s-store-text">
        <span>دانلود از</span>
        <b>اپ‌استور</b>
      </span>
    </a>
  );
}
