import { APP_STORE_ID } from "../../lib/config";
import { soonLine } from "../../lib/home/copy";

export function SoonLine({ storeId = APP_STORE_ID }: { storeId?: string }) {
  return <p className="s-soon">{soonLine(storeId)}</p>;
}
