"use client";

import { useEffect, useRef, useState } from "react";
import type { FalEntry } from "../../lib/fal/entry";
import { track } from "../../lib/stats/track";
import { persianNumber } from "../../lib/persian";
import { Nabat } from "../site/Nabat";
import { ShareSheet } from "./ShareSheet";

const SHARE_TEXT = "فال حافظ من · yebeyt.com/fal";

/** The result that replaces the hero: the first couplet, the reading, and the buttons. */
export function FalResult({ entry, onAgain }: { entry: FalEntry; onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const story = useRef<File | null>(null);
  const shareButton = useRef<HTMLButtonElement>(null);
  const [sheet, setSheet] = useState(false);

  useEffect(() => heading.current?.focus(), []);
  // Where files can be shared, the story picture is fetched now so the share starts right at the tap (a share must begin from a tap).
  useEffect(() => {
    if (typeof navigator.canShare !== "function") return;
    let live = true;
    fetch(`/api/fal/${entry.n}/story.png`)
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => {
        if (live && blob) story.current = new File([blob], `fal-${entry.n}.png`, { type: "image/png" });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [entry.n]);

  async function share() {
    track("fal-share");
    const files = story.current ? [story.current] : [];
    if (files.length && navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files, text: SHARE_TEXT });
      } catch {
        // The person closed the share sheet.
      }
      return;
    }
    setSheet(true);
  }

  function closeSheet() {
    setSheet(false);
    shareButton.current?.focus();
  }

  return (
    <section className="s-fal-hero s-fal-result" aria-labelledby="fal-result-h">
      <div className="s-fal-rhead">
        <h2 id="fal-result-h" ref={heading} tabIndex={-1}>
          فال تو
        </h2>
        <span>امروز · غزل {persianNumber(entry.n)}</span>
      </div>
      <div className="s-fal-couplet">
        <span className="s-fal-stick" aria-hidden="true">
          <Nabat width={36} height={56} />
        </span>
        <p lang="fa">
          {entry.m1}
          <br />
          {entry.m2}
        </p>
      </div>
      {entry.reading && (
        <div className="s-fal-reading">
          <h3>حافظ چی می‌گه؟</h3>
          <p>{entry.reading}</p>
          {entry.ai && <small>با کمک هوش مصنوعی</small>}
        </div>
      )}
      <div className="s-fal-actions">
        <a href={entry.path}>کل غزل و خوانش</a>
        <button ref={shareButton} type="button" onClick={share}>
          کارتش رو بفرست
        </button>
      </div>
      <button type="button" className="s-fal-again" onClick={onAgain}>
        یه نیت دیگه
      </button>
      {sheet && <ShareSheet n={entry.n} onClose={closeSheet} />}
    </section>
  );
}
