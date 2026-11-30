"use client";

import { useEffect, useState } from "react";
import { bookHref } from "../../lib/library/routes";
import { EmptyState } from "../empty/EmptyState";
import { Glyph, PoemFailedArt, icons } from "../empty/art";
import { Button } from "../ui/Button";
import type { themeClasses } from "./theme";

type Theme = (typeof themeClasses)[keyof typeof themeClasses];

/** How long the page may take before it offers «دوباره». */
export const patienceMs = 10_000;

/** The reader while the poem comes (board `EmptyReaderLoading`): the shape of the page, quietly, and after ten seconds «دوباره». */
export function ReaderLoadingShape({ theme, dark, retry }: { theme: Theme; dark: boolean; retry: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), patienceMs);
    return () => clearTimeout(timer);
  }, []);
  const bar = dark ? "bg-board-paper/20" : "bg-track-light";
  return (
    <div data-testid="reader-loading" aria-busy className="flex h-full flex-col items-center justify-center gap-[22px] px-7">
      <div className={`flex w-full flex-col gap-3.5 rounded-[26px] px-[22px] py-[34px] ${dark ? "bg-board-paper/10" : "bg-white"}`}>
        <span className={`h-[18px] w-[78%] self-start rounded-full ${bar}`} />
        <span className={`h-[18px] w-[70%] self-end rounded-full ${bar}`} />
        <span className={`mt-2.5 h-2.5 w-[60px] self-center rounded-full ${bar}`} />
      </div>
      <div className="flex gap-3.5">
        {[0, 1, 2, 3].map((n) => (
          <span key={n} className={`size-12 rounded-full ${bar}`} />
        ))}
      </div>
      {slow ? (
        <Button onClick={retry}>
          <span className="inline-flex items-center gap-2">
            <Glyph path={icons.refresh} size={18} width={2.6} />
            دوباره
          </span>
        </Button>
      ) : (
        <p role="status" className={`flex items-center gap-2 text-[13px] ${theme.secondary}`}>
          <span aria-hidden className="flex gap-1">
            <span className="h-3 w-2 rounded-[3px] bg-lapis" />
            <span className="h-3 w-2 -translate-y-[3px] rounded-[3px] bg-fire" />
          </span>
          داره باز می‌شه…
        </p>
      )}
    </div>
  );
}

/** The bundled books, which open without the internet (board `EmptyPoemOffline`). */
const bundled = [
  { label: "دیوان حافظ", path: "/hafez", color: "#2F35F5" },
  { label: "رباعیات خیام", path: "/khayyam/robaee", color: "#1C20B8" },
  { label: "دوبیتی‌های باباطاهر", path: "/babataher/2beytiha", color: "#6CCB3A" },
] as const;

/** A poem that is not on the phone and did not come (board `EmptyPoemOffline`): «دوباره» and the books that open without the internet. */
export function ReaderOffline({ theme, retry }: { theme: Theme; retry: () => void }) {
  return (
    <div role="alert" data-testid="poem-offline" className="h-full overflow-y-auto">
      <EmptyState
        className="pt-2"
        titleClassName={theme.text}
        messageClassName={theme.secondary}
        picture={<PoemFailedArt />}
        title="این شعر هنوز روی گوشیت نیست"
        message="برای باز کردنش یه بار اینترنت لازمه. بعدش همیشه روی گوشی می‌مونه."
        action={{ label: "دوباره", icon: icons.refresh, onClick: retry }}
        chips={{ title: "اینا بدون اینترنت هم باز می‌شن", items: bundled.map(({ label, path, color }) => ({ label, color, href: bookHref({ path }) })) }}
      />
    </div>
  );
}
