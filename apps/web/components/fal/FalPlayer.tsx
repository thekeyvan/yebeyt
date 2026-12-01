"use client";

import { useEffect, useRef, useState } from "react";
import type { FalEntry } from "../../lib/fal/entry";
import { FAL_WISH } from "../../lib/fal/copy";
import { pickGhazal } from "../../lib/fal/pick";
import { track } from "../../lib/stats/track";
import { persianNumber } from "../../lib/persian";
import { HistoryCard } from "./HistoryCard";
import { FalResult } from "./FalResult";
import { HoldRing } from "./HoldRing";
import { FalArt } from "./FalArt";

type State = { phase: "ring" } | { phase: "loading" } | { phase: "error" } | { phase: "result"; entry: FalEntry };

/**
 * The night panel of /fal: the hold ring, and in its place the result when the divan has been held. Nothing is stored anywhere (no cookie, no
 * storage, no address, no history entry): the number is drawn in the browser and the state lives in this component only.
 */
export function FalPlayer({ count, storeId }: { count: number; storeId: string }) {
  const [state, setState] = useState<State>({ phase: "ring" });
  const ring = useRef<HTMLButtonElement>(null);
  const goBack = useRef(false);

  useEffect(() => {
    if (state.phase === "ring" && goBack.current) {
      goBack.current = false;
      ring.current?.focus();
    }
  }, [state.phase]);

  async function open() {
    setState({ phase: "loading" });
    try {
      const response = await fetch(`/api/fal/${pickGhazal(count)}`);
      if (!response.ok) throw new Error(String(response.status));
      const entry = (await response.json()) as FalEntry;
      setState({ phase: "result", entry });
      track("fal-done");
    } catch {
      setState({ phase: "error" });
    }
  }
  const again = () => {
    goBack.current = true;
    setState({ phase: "ring" });
  };

  return (
    <>
      <p className="s-sr-only" role="status" aria-live="polite">
        {state.phase === "result" ? `فالت باز شد: غزل ${persianNumber(state.entry.n)}` : state.phase === "error" ? "فال باز نشد" : ""}
      </p>
      {state.phase === "result" ? (
        <>
          <h1 className="s-sr-only">فال حافظ</h1>
          <FalResult entry={state.entry} onAgain={again} />
          <div className="s-fal-phoneonly">
            <HistoryCard storeId={storeId} />
          </div>
        </>
      ) : (
        <section className="s-fal-hero" aria-labelledby="fal-h1">
          <h1 id="fal-h1">فال حافظ</h1>
          <p className="s-fal-lead">چشم‌هات رو ببند، نیت کن و دیوان رو نگه دار تا غزلت باز شه.</p>
          <FalArt />
          <p className="s-fal-wish" lang="fa">
            {FAL_WISH[0]}
            <br />
            {FAL_WISH[1]}
          </p>
          {state.phase === "error" ? (
            <div className="s-fal-error">
              <b>فال باز نشد</b>
              <button type="button" onClick={open}>
                دوباره
              </button>
            </div>
          ) : (
            <HoldRing buttonRef={ring} onComplete={open} busy={state.phase === "loading"} />
          )}
          <small>نیتت جایی نوشته نمی‌شه.</small>
          <noscript>
            <p className="s-fal-noscript">
              فال روی این صفحه جاوااسکریپت لازم داره؛ غزل‌های حافظ رو <a href="/hafez/ghazal">از اینجا</a> بخون
            </p>
          </noscript>
        </section>
      )}
    </>
  );
}
