"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import { feedbackPrivate } from "../../lib/feedbackPrivate";
import { Button } from "../ui/Button";
import { Glyph } from "./art";

/** The way out of an empty screen: its words, and what it does (`onClick`) or where it goes (`href`). */
export type EmptyAction = { label: string; onClick?: () => void; href?: string; /** The SVG path of a little icon before the words («دوباره» has the circling arrow). */ icon?: string };

/** «بدون اینترنت هم می‌شه: …» (what still works): a line and chips that each open something. */
export type EmptyChips = { title: string; items: readonly { label: string; color: string; href: string; onClick?: () => void }[] };

function ActionLabel({ action }: { action: EmptyAction }) {
  return action.icon ? (
    <span className="inline-flex items-center gap-2">
      <Glyph path={action.icon} size={18} width={2.6} />
      {action.label}
    </span>
  ) : (
    action.label
  );
}

/** The main button of an empty screen: lapis, white border, a link when it has an `href`. */
export function ActionButton({ action }: { action: EmptyAction }) {
  if (action.href) {
    return (
      <Link href={action.href} className="inline-flex" onClick={action.onClick}>
        <span className="inline-flex items-center justify-center rounded-button border-button border-white bg-lapis px-[22px] pt-[9px] pb-[5px] font-title text-[21px] leading-[1.5] text-white shadow-button"><ActionLabel action={action} /></span>
      </Link>
    );
  }
  return (
    <Button onClick={action.onClick}>
      <ActionLabel action={action} />
    </Button>
  );
}

function TextLink({ action }: { action: EmptyAction }) {
  const className = "text-sm font-bold text-lapis";
  return action.href ? (
    <Link href={action.href} className={className} onClick={action.onClick}>
      {action.label}
    </Link>
  ) : (
    <button type="button" className={className} onClick={action.onClick}>
      {action.label}
    </button>
  );
}

function ChipsRow({ chips }: { chips: EmptyChips }) {
  return (
    <div data-testid="empty-chips" className="flex flex-col items-center gap-2 pt-1">
      <p className="text-xs font-bold text-[#8A8698]">{chips.title}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {chips.items.map((chip) => (
          <Link key={chip.label} href={chip.href} onClick={chip.onClick} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-bold text-ink shadow-[0_2px_6px_rgba(20,17,43,0.08)]">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: chip.color }} />
            {chip.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

type EmptyStateProps = { title: string; message: string; action?: EmptyAction; link?: EmptyAction; chips?: EmptyChips; picture?: ReactNode; extra?: ReactNode; className?: string; typed?: boolean; titleClassName?: string; messageClassName?: string; titleTestId?: string };

/**
 * What a screen says when it has nothing to show or could not load: a picture (`art.tsx`), a title, one line, what else the board puts under the line (`extra`), the way out
 * (a main button and at most one link) and, when something still works, the chips of what does. `typed`: it repeats what was typed, so a feedback screenshot blanks it.
 * `titleClassName` and `messageClassName` are for a screen with its own colours (the reader's themes).
 */
export function EmptyState({ title, message, action, link, chips, picture, extra, className, typed, titleClassName, messageClassName, titleTestId }: EmptyStateProps) {
  return (
    <div data-testid="empty-state" {...(typed ? feedbackPrivate : {})} className={cn("flex flex-col items-center gap-3 px-7 pt-16 text-center", className)}>
      {picture}
      <h2 data-testid={titleTestId} className={cn("font-title text-[26px] leading-[1.4]", titleClassName ?? "text-ink")}>{title}</h2>
      <p className={cn("text-[15px] leading-[1.8]", messageClassName ?? "text-muted")}>{message}</p>
      {extra}
      {action && <ActionButton action={action} />}
      {link && <TextLink action={link} />}
      {chips && <ChipsRow chips={chips} />}
    </div>
  );
}

/** The same inside a section of a screen: a dashed card, with a picture when the board has one. */
export function EmptyCard({ title, message, action, link, picture }: { title: string; message: string; action?: EmptyAction; link?: EmptyAction; picture?: ReactNode }) {
  return (
    <div data-testid="empty-card" className={cn("flex flex-col items-center gap-2 rounded-card border-[3px] border-dashed border-[#C9C5D3] p-[18px] text-center", picture ? "bg-white/70" : undefined)}>
      {picture}
      <h3 className={cn("font-title leading-[1.4] text-ink", picture ? "text-[22px]" : "text-xl")}>{title}</h3>
      <p className="text-[13px] leading-[1.8] text-muted">{message}</p>
      {action && <ActionButton action={action} />}
      {link && <TextLink action={link} />}
    </div>
  );
}

/** The same as one row of a screen's section (the profile's divan): a picture disc, the words and a small button, in a dashed card. */
export function EmptyStrip({ icon, title, message, action }: { icon: ReactNode; title: string; message: string; action: EmptyAction }) {
  const pill = "inline-flex h-[38px] shrink-0 items-center rounded-full bg-lapis px-3.5 text-[13px] font-bold text-white";
  return (
    <div data-testid="empty-strip" className="flex items-center gap-3 rounded-[22px] border-[3px] border-dashed border-[#C9C5D3] bg-white p-3.5">
      <span aria-hidden className="flex shrink-0">{icon}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 className="font-ui text-[15px] font-bold text-ink">{title}</h3>
        <p className="text-xs leading-[1.6] text-muted">{message}</p>
      </div>
      {action.href ? (
        <Link href={action.href} onClick={action.onClick} className={pill}>{action.label}</Link>
      ) : (
        <button type="button" onClick={action.onClick} className={pill}>{action.label}</button>
      )}
    </div>
  );
}
