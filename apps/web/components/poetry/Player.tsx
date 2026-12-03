"use client";

import { useRef, useState } from "react";
import { persianNumber } from "../../lib/persian";

/** One recitation of Ganjoor's API; only what we use. */
type Recitation = { mp3Url: string; inSyncWithText: boolean; audioOrder: number; audioArtist?: string; audioArtistUrl?: string };
type State = "idle" | "loading" | "playing" | "paused" | "none" | "failed";

const RECITATIONS = "https://api.ganjoor.net/api/ganjoor/poem";

/** The recitation to play: the first in sync with the text, else the first. */
export function pickRecitation(list: Recitation[]): Recitation | undefined {
  const ordered = [...list].sort((a, b) => a.audioOrder - b.audioOrder);
  return ordered.find((item) => item.inSyncWithText) ?? ordered[0];
}

/** «۱:۰۵». */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return persianNumber(`${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`);
}

const MESSAGES: Partial<Record<State, string>> = { none: "این شعر هنوز خوانش نداره", failed: "خوانش باز نشد" };

/**
 * The recitation bar. Nothing is asked of Ganjoor until the first press of play: then the poem's recitations are fetched and the chosen one plays in an
 * <audio>. A browser that refuses to start sound after the wait leaves the audio loaded, and the next press plays it.
 */
export function Player({ poemId, label }: { poemId: number; label: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<State>("idle");
  const [time, setTime] = useState({ position: 0, duration: 0 });
  const loaded = useRef(false);
  const [voice, setVoice] = useState<Pick<Recitation, "audioArtist" | "audioArtistUrl">>();

  async function start() {
    const element = audio.current!;
    setState("loading");
    try {
      const response = await fetch(`${RECITATIONS}/${poemId}/recitations`);
      if (!response.ok) throw new Error(String(response.status));
      const pick = pickRecitation((await response.json()) as Recitation[]);
      if (!pick) return setState("none");
      setVoice({ audioArtist: pick.audioArtist, audioArtistUrl: pick.audioArtistUrl });
      element.src = pick.mp3Url;
      loaded.current = true;
      await element.play();
    } catch (error) {
      if ((error as DOMException).name === "NotAllowedError" && loaded.current) setState("paused");
      else if ((error as DOMException).name !== "AbortError") setState("failed");
    }
  }

  function press() {
    const element = audio.current!;
    if (state === "playing") element.pause();
    else if (loaded.current && state === "paused") void element.play();
    else if (state === "idle" || state === "failed") void start();
  }

  const message = MESSAGES[state];
  const busy = state === "loading";
  return (
    <div className="s-player">
      <button type="button" className="s-player-btn" onClick={press} disabled={busy || state === "none"} aria-label={state === "playing" ? "مکث" : "پخش خوانش"}>
        {state === "playing" ? (
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
          </svg>
        ) : (
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M7 4.5v15l12.5-7.5z" />
          </svg>
        )}
      </button>
      <div className="s-player-body">
        <span className="s-player-title">{label}</span>
        {voice?.audioArtist && (
          <span className="s-player-voice" data-testid="player-voice">
            با صدای{" "}
            {voice.audioArtistUrl?.startsWith("https://") ? (
              <a href={voice.audioArtistUrl} target="_blank" rel="noopener">
                {voice.audioArtist}
              </a>
            ) : (
              voice.audioArtist
            )}
          </span>
        )}
        <progress value={time.position} max={time.duration || 1} aria-label="جای خوانش" />
      </div>
      <span className="s-player-time" role="status">
        {message ?? (busy ? "یه لحظه…" : `${clock(time.position)} / ${clock(time.duration)} · از گنجور`)}
      </span>
      <audio
        ref={audio}
        preload="none"
        onPlay={() => setState("playing")}
        onPause={() => setState("paused")}
        onEnded={() => setState("paused")}
        onError={() => loaded.current && setState("failed")}
        onTimeUpdate={(event) => setTime({ position: event.currentTarget.currentTime, duration: event.currentTarget.duration || 0 })}
      />
    </div>
  );
}
