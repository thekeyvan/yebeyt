import type { Row } from "../../lib/poetry/pages";

/** «معنی بیت به بیت» and «خوانش», for the poems that have them. */
export function RowTags({ row }: { row: Row }) {
  return (
    <>
      {row.meaning && <small className="s-tag">معنی بیت به بیت</small>}
      {row.recited && <small className="s-tag">خوانش</small>}
    </>
  );
}
