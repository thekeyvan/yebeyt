"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import { feedbackPrivate } from "../../lib/feedbackPrivate";
import { Button } from "../ui/Button";

/** The way out of an empty screen: its words, and what it does (`onClick`) or where it goes (`href`). */
export type EmptyAction = { label: string; onClick?: () => void; href?: string };

/** The main button of an empty screen: lapis, white border, a link when it has an `href`. */
export function ActionButton({ action }: { action: EmptyAction }) {
  if (action.href) {
    return (
      <Link href={action.href} className="inline-flex" onClick={action.onClick}>
        <span className="inline-flex items-center justify-center rounded-button border-button border-white bg-lapis px-[22px] pt-[9px] pb-[5px] font-title text-[21px] leading-[1.5] text-white shadow-button">{action.label}</span>
      </Link>
    );
  }
  return <Button onClick={action.onClick}>{action.label}</Button>;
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

/**
 * What a screen says when it has nothing to show or could not load: a title, one line and the way out (a main button and at most one link). `typed`: it repeats what
 * was typed, so a feedback screenshot blanks it.
 * `picture` is the slot for the art the empty screens get later.
 */
export function EmptyState({ title, message, action, link, picture, className, typed }: { title: string; message: string; action?: EmptyAction; link?: EmptyAction; picture?: ReactNode; className?: string; typed?: boolean }) {
  return (
    <div data-testid="empty-state" {...(typed ? feedbackPrivate : {})} className={cn("flex flex-col items-center gap-3 px-7 pt-16 text-center", className)}>
      {picture}
      <h2 className="font-title text-[26px] leading-[1.4] text-ink">{title}</h2>
      <p className="text-[15px] leading-[1.8] text-muted">{message}</p>
      {action && <ActionButton action={action} />}
      {link && <TextLink action={link} />}
    </div>
  );
}

/** The same inside a section of a screen: a dashed card. */
export function EmptyCard({ title, message, action, link }: { title: string; message: string; action?: EmptyAction; link?: EmptyAction }) {
  return (
    <div data-testid="empty-card" className="flex flex-col items-center gap-2 rounded-card border-[3px] border-dashed border-[#C9C5D3] p-[18px] text-center">
      <h3 className="font-title text-xl leading-[1.4] text-ink">{title}</h3>
      <p className="text-[13px] leading-[1.8] text-muted">{message}</p>
      {action && <ActionButton action={action} />}
      {link && <TextLink action={link} />}
    </div>
  );
}
