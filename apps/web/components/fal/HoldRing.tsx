"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type Ref } from "react";

/** How long the divan is held, in milliseconds. */
export const HOLD_MS = 2000;
const RADIUS = 74;
const CIRCLE = 2 * Math.PI * RADIUS;

/**
 * The hold ring: a real button that is held for two seconds, with the mouse, a finger, or Space or Enter. The amber arc fills while it is held;
 * letting go, leaving it or a cancelled touch before the end starts over. `onComplete` is called once at the end.
 */
export function HoldRing({ onComplete, busy = false, buttonRef }: { onComplete: () => void; busy?: boolean; buttonRef?: Ref<HTMLButtonElement> }) {
  const [progress, setProgress] = useState(0);
  const hold = useRef<{ frame: number; timer: number } | null>(null);
  const complete = useRef(onComplete);
  complete.current = onComplete;

  const cancel = () => {
    if (!hold.current) return;
    cancelAnimationFrame(hold.current.frame);
    clearTimeout(hold.current.timer);
    hold.current = null;
  };
  const reset = () => {
    cancel();
    setProgress(0);
  };
  const begin = () => {
    if (hold.current || busy) return;
    const start = performance.now();
    const tick = () => {
      setProgress(Math.min(1, (performance.now() - start) / HOLD_MS));
      if (hold.current) hold.current.frame = requestAnimationFrame(tick);
    };
    hold.current = {
      frame: requestAnimationFrame(tick),
      timer: window.setTimeout(() => {
        cancel();
        setProgress(1);
        complete.current();
      }, HOLD_MS),
    };
  };
  useEffect(() => cancel, []);

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    begin();
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) reset();
  };
  const press = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) begin();
  };
  const release = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!busy) reset();
  };

  // The keys never make a click (their keydown and keyup are prevented), so a click with no detail comes from assistive technology such as NVDA
  // browse mode or VoiceOver on macOS, which click with detail 0 and cannot hold: it opens the fal at once (iOS VoiceOver may send detail 1 and uses
  // double-tap-and-hold). A mouse or finger click has detail 1 or more and does nothing.
  const click = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail !== 0 || busy) return;
    reset();
    complete.current();
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      className="s-ring"
      aria-label="۲ ثانیه نگه دار تا فالت باز شه"
      aria-disabled={busy || undefined}
      data-holding={progress > 0 && progress < 1 ? "" : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => !busy && reset()}
      onPointerCancel={() => !busy && reset()}
      onPointerLeave={() => !busy && reset()}
      onClick={click}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={press}
      onKeyUp={release}
      onBlur={() => !busy && reset()}
    >
      <svg aria-hidden="true" width="168" height="168" viewBox="0 0 168 168">
        <circle cx="84" cy="84" r={RADIUS} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="10" />
        {progress > 0 && <circle cx="84" cy="84" r={RADIUS} fill="none" stroke="var(--color-amber)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${CIRCLE * progress} ${CIRCLE}`} transform="rotate(-90 84 84)" />}
      </svg>
      <span className="s-ring-face">
        <span>نگه دار</span>
        <small>۲ ثانیه</small>
      </span>
    </button>
  );
}
