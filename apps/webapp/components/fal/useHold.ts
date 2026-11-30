"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { FalHold } from "../../lib/fal/hold";

/** The haptics of the ring, where the browser has them (Android; iOS Safari has none, and nothing happens there): light, medium, then the success. */
const buzz: Record<number, number | number[]> = { 1: 10, 2: 20, 3: [30, 40, 60] };

/**
 * The ring's hold (Fal/FalIntroScreen.swift): pointer events (`pointerdown`, `pointerup`, `pointercancel`, `pointerleave`) and, from the keyboard,
 * holding Space or Enter work the same. `onDone` is told once, when the ring is full; `finish` opens at once («باز کن»).
 */
export function useHold(onDone: () => void) {
  const [hold, setHold] = useState(FalHold.idle);
  const latest = useRef(hold);
  const done = useRef(onDone);
  done.current = onDone;
  const apply = (next: FalHold) => {
    latest.current = next;
    setHold(next);
  };

  // A frame at a time while a finger is down or the ring drains.
  const active = hold.isActive;
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const tick = () => {
      const step = latest.current.advance(performance.now());
      apply(step.hold);
      if (step.completed) done.current();
      if (step.hold.isActive) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);

  const pulse = hold.pulse;
  useEffect(() => {
    const pattern = buzz[pulse];
    if (pattern !== undefined && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
  }, [pulse]);

  const press = () => {
    if (!latest.current.isHolding && !latest.current.isDone) apply(latest.current.press(performance.now()));
  };
  const release = () => {
    const step = latest.current.release(performance.now());
    apply(step.hold);
    if (step.completed) done.current();
  };

  return {
    hold,
    finish() {
      if (latest.current.isDone) return;
      apply(latest.current.finish());
      done.current();
    },
    reset: () => apply(latest.current.reset()),
    handlers: {
      onPointerDown: (event: PointerEvent) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        press();
      },
      onPointerUp: release,
      onPointerCancel: release,
      onPointerLeave: release,
      onBlur: release,
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) press();
      },
      onKeyUp: (event: KeyboardEvent) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        release();
      },
      onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
  };
}
