"use client";

import Link from "next/link";
import { useBookIndex, useProgress, type LibraryData } from "../../lib/library/browser";
import { bookKind, type BookSection, type LibraryBook, type LibraryPoet } from "../../lib/library/models";
import { poetBooks } from "../../lib/library/poetPage";
import { bookHref, poetBooksHref, sectionHref } from "../../lib/library/routes";
import { persianDigits } from "../../lib/persian";
import { ChevronLeftIcon } from "../ui/icons";
import { BookCover } from "./BookCover";
import { ProgressBar } from "./chrome";
import { tokenColor } from "./palette";

/** A page with the book's spine on its edge (a section of the one book). */
function SectionTile({ book, section }: { book: LibraryBook; section: BookSection }) {
  return (
    <Link
      href={sectionHref(section.path)}
      data-testid={`poet-section-${section.id}`}
      className="flex min-h-[54px] items-center gap-2.5 rounded-xl bg-[#FBF8F1] py-[9px] pe-4 ps-2.5 text-ink"
      style={{ boxShadow: `inset -6px 0 0 ${tokenColor[book.color]}` }}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-sm font-bold">{section.title}</span>
        <span className="text-[11px] text-muted">{`${persianDigits(section.count)} ${section.unit}`}</span>
      </span>
      <span className="text-muted">
        <ChevronLeftIcon size={14} lineWidth={2.6} />
      </span>
    </Link>
  );
}

/** «کتابِ حافظ»: the cover, where reading was left, «باز کن», and a tile for each section. */
function OneBook({ data, poet, book, sections }: { data: LibraryData; poet: LibraryPoet; book: LibraryBook; sections: BookSection[] }) {
  const last = useProgress().last;
  const reading = last?.path.startsWith(`${book.path}/`) ? last : undefined;
  const fraction = useBookIndex(data, reading ? book : undefined)?.fraction(reading?.path ?? "") ?? 0;
  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-white p-3.5 shadow-[0_3px_12px_rgba(20,17,43,0.1)]">
      <Link href={bookHref(book)} data-testid="poet-book" className="flex items-center gap-3.5 text-ink">
        <BookCover color={book.color} className="w-[84px] shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col gap-[5px]">
          <span className="text-[11px] font-bold text-muted">{`کتابِ ${poet.name}`}</span>
          <span className="line-clamp-2 font-title text-2xl leading-[1.3]">{book.title}</span>
          {reading && (
            <>
              <span className="text-xs text-[#4A4660]">{`ادامه: ${reading.title}`}</span>
              <ProgressBar fraction={fraction} height={6} track="bg-track-light" fill="bg-lapis" />
            </>
          )}
        </span>
        <span className="shrink-0 rounded-full bg-lapis px-3.5 py-2 text-[13px] font-bold text-white">باز کن</span>
      </Link>
      <div className="grid grid-cols-2 gap-2">
        {sections.map((section) => (
          <SectionTile key={section.id} book={book} section={section} />
        ))}
      </div>
    </div>
  );
}

/** «کتاب‌های سعدی · ۶ کتاب» and a row of covers that scrolls sideways. */
function Shelf({ poet, books }: { poet: LibraryPoet; books: LibraryBook[] }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2">
        <h2 className="font-title text-[22px] text-ink">{`کتاب‌های ${poet.name}`}</h2>
        <span className="flex-1 text-xs text-muted">{`${persianDigits(books.length)} کتاب`}</span>
        <Link href={poetBooksHref(poet.slug)} data-testid="poet-books-all" className="text-[13px] font-bold text-lapis">
          همه
        </Link>
      </div>
      <div className="-mx-[18px] flex gap-3.5 overflow-x-auto px-[18px] pt-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {books.map((book) => (
          <Link key={book.id} href={bookHref(book)} data-testid={`poet-book-${book.id}`} className="flex w-24 shrink-0 flex-col gap-[5px]">
            <BookCover color={book.color} className="w-full" />
            <span className="line-clamp-2 font-title text-[15px] leading-[1.5] text-ink">{book.title}</span>
            <span className="-mt-1 text-[11px] text-muted">{bookKind[book.type]}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** The poet's books as books: the one book with its sections, or the shelf (Library/PoetBooks.swift). */
export function PoetBooks({ data, poet }: { data: LibraryData; poet: LibraryPoet }) {
  const books = poetBooks(data.library, poet.slug);
  if (!books) return null;
  return books.kind === "book" ? <OneBook data={data} poet={poet} book={books.book} sections={books.sections} /> : <Shelf poet={poet} books={books.books} />;
}
