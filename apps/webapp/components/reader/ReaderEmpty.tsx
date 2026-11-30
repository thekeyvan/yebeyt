"use client";

import { useEffect, useState } from "react";
import { useLibraryData, useLoaded } from "../../lib/library/browser";
import { bookHref } from "../../lib/library/routes";
import { poetryStore } from "../../lib/poetry/browser";
import { EmptyState } from "../empty/EmptyState";
import { notFoundMessage } from "../empty/NotFoundState";
import { Glyph, NotFoundArt, PoemFailedArt, icons } from "../empty/art";
import { tokenColor } from "../library/palette";
import { Button } from "../ui/Button";
import type { themeClasses } from "./theme";

type Theme = (typeof themeClasses)[keyof typeof themeClasses];

/** How long the page may take before it offers «دوباره». */
export const patienceMs = 10_000;

/** The reader while the poem comes (board `EmptyReaderLoading`): the shape of the page, quietly, and after ten seconds «دوباره». */
export function ReaderLoadingShape({ theme, dark, retry }: { theme: Theme; dark: boolean; retry: () => void }) {
  const [slow, setSlow] = useState(false);
  /** «دوباره» counts here: each count shows the waiting line again and starts the ten seconds over. */
  const [restarts, setRestarts] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), patienceMs);
    return () => clearTimeout(timer);
  }, [restarts]);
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
        <Button
          onClick={() => {
            setSlow(false);
            setRestarts((n) => n + 1);
            retry();
          }}
        >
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

/** A poem that is not there at all, a bad link or Ganjoor's 404 (board `EmptyNotFound`): the way home, and back out of the reader. */
export function ReaderMissing({ theme, close }: { theme: Theme; close: () => void }) {
  return (
    <div role="alert" data-testid="poem-missing" className="h-full overflow-y-auto">
      <EmptyState
        className="pt-2"
        titleClassName={theme.text}
        messageClassName={theme.secondary}
        picture={<NotFoundArt />}
        title="این شعر پیدا نشد"
        message={notFoundMessage}
        action={{ label: "برو به خونه", href: "/" }}
        link={{ label: "برگرد", onClick: close }}
      />
    </div>
  );
}

/** The library's books whose poems are bundled (they open without the internet), in the library's order. */
function useBundledBooks() {
  const { value: library } = useLibraryData();
  const { value: store } = useLoaded(poetryStore);
  if (!library || !store) return [];
  const bundled = store.bundledPaths;
  return library.library.books.filter((book) => bundled.some((path) => path === book.path || path.startsWith(`${book.path}/`)));
}

/** A poem that did not come (board `EmptyPoemOffline`): «دوباره» and the bundled books, which open without the internet. */
export function ReaderOffline({ theme, retry }: { theme: Theme; retry: () => void }) {
  const books = useBundledBooks();
  return (
    <div role="alert" data-testid="poem-offline" className="h-full overflow-y-auto">
      <EmptyState
        className="pt-2"
        titleClassName={theme.text}
        messageClassName={theme.secondary}
        picture={<PoemFailedArt />}
        title="این شعر هنوز اینجا نیست"
        message="برای باز کردنش یه بار اینترنت لازمه. بعدش همیشه اینجا می‌مونه."
        action={{ label: "دوباره", icon: icons.refresh, onClick: retry }}
        chips={books.length > 0 ? { title: "اینا بدون اینترنت هم باز می‌شن", items: books.map((book) => ({ label: book.title, color: tokenColor[book.color], href: bookHref(book) })) } : undefined}
      />
    </div>
  );
}
