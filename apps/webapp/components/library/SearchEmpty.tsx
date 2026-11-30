"use client";

import { normalize } from "../../lib/library/normalize";
import { EmptyState } from "../empty/EmptyState";
import { SearchArt, SearchStartArt } from "../empty/art";

/** What people look for these days, in the board's order (a fixed list: nothing on the server counts searches). */
export const trending = ["حافظ", "عشق", "شب یلدا", "خیام", "دلتنگی"] as const;

/** The example rows: the kind, a text that finds something, and how it is shown; the last is a piece of a couplet. */
const examples = [
  { kind: "اسم شاعر", text: "مولانا", shown: "مولانا" },
  { kind: "اسم کتاب", text: "رباعیات خیام", shown: "رباعیات خیام" },
  { kind: "تیکه‌ای از بیت", text: "سمرقند و بخارا را", shown: "…سمرقند و بخارا را" },
] as const;

/** The search before anything is typed (board `EmptySearchStart`): what can be looked for, with rows that fill the field, and what people look for these days. */
export function SearchStart({ search }: { search: (text: string) => void }) {
  return (
    <div data-testid="search-start" className="flex flex-col gap-3.5">
      <div className="flex flex-col items-center gap-1.5 pt-1.5">
        <SearchStartArt />
        <h2 className="font-title text-2xl text-ink">دنبال چی می‌گردی؟</h2>
        <p className="text-[13px] text-muted">هر کدوم از اینا رو می‌شه پیدا کرد:</p>
      </div>
      <div className="flex flex-col gap-2">
        {examples.map((example) => (
          <button key={example.text} type="button" data-testid={`search-example-${example.text}`} onClick={() => search(example.text)} className="flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-3 text-start shadow-[0_2px_6px_rgba(20,17,43,0.05)]">
            <span className="min-w-[74px] text-xs font-bold text-[#8A8698]">{example.kind}</span>
            <span className={example.kind === "تیکه‌ای از بیت" ? "font-poem text-[17px]" : "text-[15px] font-medium"}>{example.shown}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-[13px] font-bold text-ink">این روزا زیاد می‌گردن</h3>
        <div className="flex flex-wrap gap-2">
          {trending.map((word) => (
            <button key={word} type="button" data-testid={`search-trending-${word}`} onClick={() => search(word)} className="h-[34px] rounded-full bg-white px-3.5 text-[13px] font-medium text-ink">
              {word}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Tip({ children }: { children: string }) {
  return (
    <p className="flex items-baseline gap-2 text-[13px] leading-[1.7] text-muted">
      <span aria-hidden className="size-[7px] shrink-0 rounded-full bg-lapis" />
      {children}
    </p>
  );
}

/**
 * A search that found nothing (board `EmptySearchNone`): the words, the closest name when there is one, two ways to try again and «پاک کن و از اول». It repeats what was
 * typed, so a feedback screenshot blanks it.
 */
export function SearchNone({ query, suggestion, pick, clear }: { query: string; suggestion?: string; pick: (name: string) => void; clear: () => void }) {
  const typed = query.trim();
  const words = normalize(typed).split(" ");
  return (
    <EmptyState
      typed
      className="pt-6"
      picture={<SearchArt />}
      title="چیزی پیدا نکردیم"
      message={`برای «${typed}» نه شاعری بود، نه کتابی، نه بیتی.`}
      link={{ label: "پاک کن و از اول", onClick: clear }}
      extra={
        <>
          {suggestion && (
            <button type="button" data-testid="search-suggestion" onClick={() => pick(suggestion)} className="rounded-full bg-white px-3.5 py-2 text-[13px] text-ink shadow-[0_2px_6px_rgba(20,17,43,0.08)]">
              شاید منظورت <b className="text-lapis">{suggestion}</b> بود؟
            </button>
          )}
          <div className="flex w-full flex-col gap-1.5 rounded-[18px] bg-white/70 px-3.5 py-3 text-start">
            {words.length > 1 && <Tip>{`یه کلمه کمتر بنویس، مثلاً فقط «${words[0]}».`}</Tip>}
            <Tip>املای دیگه رو امتحان کن: «کآرام» یا «که آرام».</Tip>
          </div>
        </>
      }
    />
  );
}
