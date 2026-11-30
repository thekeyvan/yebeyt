"use client";

import { useEffect, useRef } from "react";

/** The two pictures of a fal as downloads, for a browser that cannot share files; it sits in the page (not modal). Escape or the button closes it. */
export function ShareSheet({ n, onClose }: { n: number; onClose: () => void }) {
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="s-fal-sheet" role="group" aria-label="کارت فال" onKeyDown={(event) => event.key === "Escape" && onClose()}>
      <a ref={first} href={`/api/fal/${n}/story.png`} download={`fal-${n}-story.png`}>
        عکس استوری
      </a>
      <a href={`/api/fal/${n}/card.png`} download={`fal-${n}-post.png`}>
        عکس پست
      </a>
      <button type="button" onClick={onClose}>
        بستن
      </button>
    </div>
  );
}
