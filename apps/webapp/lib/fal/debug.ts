import { devPagesEnabled } from "../dev";

/** `sessionStorage.beytFalPoem = "255"` (the phone's `-beytFalPoem 255`): the fal always draws this ghazal. Debug builds only. */
export function falPoem(storage: Pick<Storage, "getItem"> = sessionStorage): number | undefined {
  const value = devPagesEnabled() ? storage.getItem("beytFalPoem") : null;
  return value !== null && /^\d{1,4}$/.test(value) ? Number(value) : undefined;
}

/** `sessionStorage.beytSeedFals = "4"` (the phone's `-beytSeedFals 4`): that many past fals are kept first. Debug builds only. */
export function seedFals(storage: Pick<Storage, "getItem"> = sessionStorage): number | undefined {
  const value = devPagesEnabled() ? storage.getItem("beytSeedFals") : null;
  return value !== null && /^\d{1,2}$/.test(value) ? Number(value) : undefined;
}
