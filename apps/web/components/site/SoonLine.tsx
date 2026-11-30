import { APP_STORE_ID } from "../../lib/config";
import { soonLine } from "../../lib/home/copy";

export function SoonLine({ storeId = APP_STORE_ID, light = false }: { storeId?: string; light?: boolean }) {
  return <p className={light ? "s-soon s-soon-light" : "s-soon"}>{soonLine(storeId)}</p>;
}
