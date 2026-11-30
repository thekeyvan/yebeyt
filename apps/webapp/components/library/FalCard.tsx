"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { usePress } from "../../lib/motion";
import { BookIcon } from "../ui/icons";

/** «فال حافظ»: «باز کن» opens the fal's intro over the tabs (`FalScreen`) (Explore/FalCard.swift). */
export function FalCard() {
  const router = useRouter();
  const press = usePress();

  return (
    <motion.button
      type="button"
      {...press}
      onClick={() => router.push("/fal")}
      aria-label="فال حافظ، باز کن"
      data-testid="fal"
      className="flex w-full items-center gap-3.5 rounded-[26px] border-[5px] border-white bg-lapis px-4 py-3.5 text-start text-white shadow-[0_4px_14px_rgba(20,17,43,0.2)]"
    >
      <span aria-hidden className="grid size-[54px] shrink-0 -rotate-[8deg] place-items-center rounded-full border-4 border-white bg-amber text-ink shadow-[0_2px_6px_rgba(20,17,43,0.25)]">
        <BookIcon size={26} lineWidth={2} />
      </span>
      <span aria-hidden className="min-w-0 flex-1">
        <span className="block truncate font-title text-2xl leading-[1.4]">فال حافظ</span>
        <span className="block text-[13px] text-[#D6D8FF]">یه نیت کن، دیوان رو باز کن</span>
      </span>
      <span aria-hidden className="rounded-[14px] bg-white px-3.5 pt-2 pb-1 font-title text-[17px] leading-[1.4] text-lapis">
        باز کن
      </span>
    </motion.button>
  );
}
