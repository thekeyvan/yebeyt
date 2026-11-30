import { StoreButton } from "../site/StoreButton";

/** The store button, or until the app has an id a chip that says it is coming. */
export function AppCta({ storeId, small = false }: { storeId: string; small?: boolean }) {
  return storeId ? <StoreButton storeId={storeId} small={small} /> : <span className="s-chip-soon">توی اپ آیفون، به‌زودی</span>;
}
