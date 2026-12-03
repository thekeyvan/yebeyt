"use client";

import { motion } from "motion/react";
import { isPlaying, type RecitationPlayer } from "../../lib/reader/player";
import { usePress } from "../../lib/motion";
import { ReciterLine } from "../ui/ReciterLine";
import { PlayIcon } from "../ui/icons";
import { usePlayerView } from "../reader/usePlayerView";

/**
 * The player of the fal's whole-ghazal view (Fal/FalListenBar.swift): a dark bar with the play or pause button, «خوانش · از بیتِ فالت» and how far the recitation
 * has gone (by couplets). It is only drawn when the ghazal has a recitation.
 */
export function FalListenBar({ player, count, onToggle }: { player: RecitationPlayer; count: number; onToggle: () => void }) {
  const view = usePlayerView(player);
  const press = usePress();
  if (!view?.isAvailable) return null;
  const playing = isPlaying(view);
  const progress = count > 0 && view.state !== "idle" && view.activeCouplet !== undefined ? (view.activeCouplet + 1) / count : 0;
  return (
    <div data-testid="fal-listen-bar" className="absolute inset-x-4 bottom-[26px] mx-auto flex max-w-[480px] items-center gap-3 rounded-[22px] bg-ink px-3.5 py-2.5 text-white shadow-[0_6px_18px_rgba(20,17,43,0.3)]">
      <motion.button type="button" {...press} aria-label={playing ? "مکث" : "پخش خوانش"} data-testid="fal-listen-toggle" onClick={onToggle} className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink">
        {playing ? (
          <span className="flex gap-[3px]">
            <span className="h-[15px] w-1 rounded-sm bg-current" />
            <span className="h-[15px] w-1 rounded-sm bg-current" />
          </span>
        ) : (
          <PlayIcon size={16} />
        )}
      </motion.button>
      <div className="flex min-w-0 flex-1 flex-col gap-[5px]">
        <span className="text-xs font-bold">{view.state === "idle" ? "بشنو · از بیتِ فالت" : "خوانش · از بیتِ فالت"}</span>
        {view.voice && <ReciterLine name={view.voice.audioArtist} url={view.voice.audioArtistUrl} className="text-[11px] text-white/70" />}
        <span className="h-1 rounded-sm bg-white/25">
          <span className="block h-1 rounded-sm bg-amber" style={{ width: `${progress * 100}%` }} />
        </span>
      </div>
    </div>
  );
}
