"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { usePress } from "../../lib/motion";
import { useGame } from "../games/GameCover";
import { CloseIcon } from "../ui/icons";

/** A 44 px round button of the fal's header: white on paper, a light veil on the night. */
export function FalRoundButton({ label, onClick, dark, testId, children }: { label: string; onClick: () => void; dark?: boolean; testId?: string; children: ReactNode }) {
  const press = usePress();
  return (
    <motion.button
      type="button"
      {...press}
      aria-label={label}
      data-testid={testId}
      onClick={onClick}
      className={`grid size-11 shrink-0 place-items-center rounded-full ${dark ? "bg-white/14 text-white" : "bg-white text-ink shadow-[0_2px_4px_rgba(20,17,43,0.16)]"}`}
    >
      {children}
    </motion.button>
  );
}

/** The header of every fal screen: the round close button first (at the right), the title with its line under it, and the round button at the left (past fals, share) or nothing. */
export function FalBar({ title, subtitle, dark, trailing, onClose }: { title: string; subtitle?: string; dark?: boolean; trailing?: ReactNode; onClose?: () => void }) {
  const { requestClose } = useGame();
  return (
    <div className="flex items-center gap-2.5 px-5 pt-[calc(env(safe-area-inset-top)+8px)]">
      <FalRoundButton label="بستن" dark={dark} testId="fal-close" onClick={onClose ?? requestClose}>
        <CloseIcon size={18} lineWidth={2.6} />
      </FalRoundButton>
      <div className={`min-w-0 flex-1 text-center ${dark ? "text-white" : "text-ink"}`}>
        <h1 className="truncate font-title text-xl leading-[1.3]">{title}</h1>
        {subtitle && <p className={`text-xs leading-[1.5] ${dark ? "text-white/70" : "text-muted"}`}>{subtitle}</p>}
      </div>
      {trailing ?? <span aria-hidden className="size-11 shrink-0" />}
    </div>
  );
}
