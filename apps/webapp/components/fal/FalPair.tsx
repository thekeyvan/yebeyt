"use client";

import { useEffect, useRef, useState } from "react";
import type { Services } from "../../lib/account/services";
import { nameOf, type PersonShort } from "../../lib/friends/models";
import { persianDigits } from "../../lib/persian";
import { playCopy } from "../../lib/play/copy";
import { otherThan } from "../../lib/play/models";
import { useStore } from "../../lib/library/browser";
import { Art, At, ChallengeGoneArt, Sparkle } from "../empty/art";
import { GameEmpty, GameLoading } from "../games/chrome";
import { FacePerson } from "../friends/FacePerson";
import { ClosedDivan, Nabat, nightStyle } from "./art";
import { FalBar } from "./chrome";
import { FalRing } from "./FalRing";

/** The haptics of the ring, where the browser has them (Android; iOS Safari has none): light, medium, then the success when the divan opens. */
const buzz: Record<number, number | number[]> = { 1: 10, 2: 20, 3: [30, 40, 60] };

/** What opens a فال دونفره: a friend to make the game for, or a game that exists (an invitation, a link game). */
export type FalPairStart = { gameId?: string; friend?: PersonShort };

/**
 * `FalPair` (Fal/FalPairScreen.swift): both of us hold. The two rings are drawn from `FalPairHold` (mine follows my finger, theirs comes over the socket), and the ring
 * at the bottom is the one to press (pointer, or Space and Enter). The game is made here when the screen was opened with a friend (the invitation goes to their chat),
 * or read when it exists. Letting go resets both; the server says when the divan opens, and then `onOpened` is told the ghazal.
 */
export function FalPair({ services, start, onClose, onOpened }: { services: Services; start: FalPairStart; onClose?: () => void; onOpened: (path: string, friend: PersonShort) => void }) {
  const { games } = services;
  useStore(games);
  const me = services.session.user?.username;
  const myFace = useStore(services.avatar) ?? null;
  const [gameId, setGameId] = useState(start.gameId);
  const [failure, setFailure] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(false);
  const asked = useRef(-1);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Makes the game for the friend, or reads the one that exists. Once for each try, whatever happens to the effect.
  useEffect(() => {
    if (asked.current === attempt) return;
    asked.current = attempt;
    void (async () => {
      try {
        let id = gameId;
        if (id) {
          if (!(await games.load(id))) throw new Error("gone");
        } else {
          id = (await games.createFal(start.friend?.username)).id;
        }
        if (mounted.current) {
          setFailure(undefined);
          setGameId(id);
        }
      } catch (error) {
        if (mounted.current) setFailure(error instanceof Error && error.message === "gone" ? "این فال پیدا نشد یا تموم شده" : playCopy.gameError(error));
      }
    })();
  }, [attempt]);

  const game = gameId ? games.game(gameId) : undefined;
  const state = gameId ? games.fal(gameId) : undefined;
  const player = me && game ? otherThan(game, me) : undefined;
  const other: PersonShort = player ? { username: player.username, displayName: player.displayName, avatar: player.avatar } : (start.friend ?? { username: "", displayName: "دوستت", avatar: null });
  const playing = game?.status === "active";

  // A frame at a time while a ring fills or drains.
  const active = state?.isActive ?? false;
  useEffect(() => {
    if (!gameId || !active) return;
    let frame = 0;
    const tick = () => {
      games.advanceFal(gameId);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [gameId, active]);

  const pulse = state?.pulse ?? 0;
  useEffect(() => {
    const pattern = buzz[pulse];
    if (pattern !== undefined && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
  }, [pulse]);

  // The full rings and the success are seen for a moment before the result.
  const path = state?.path;
  useEffect(() => {
    if (!path) return;
    const timer = setTimeout(() => onOpened(path, other), 700);
    return () => clearTimeout(timer);
  }, [path]);

  // A key held while the tab is switched away never comes up: the finger is lifted when the page is hidden.
  useEffect(() => {
    const hidden = () => document.visibilityState === "hidden" && games.letGoFals();
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [games]);

  // A finger left down would keep the other ring full.
  const latest = useRef({ games, gameId });
  latest.current = { games, gameId };
  useEffect(
    () => () => {
      const { games: all, gameId: id } = latest.current;
      if (id && all.fal(id).fingerDown) all.holdFal(id, false);
    },
    [],
  );

  if (failure) {
    return <GameEmpty title={failure} message="یه بار دیگه امتحان کن." picture={<ChallengeGoneArt />} action={{ label: "دوباره", onClick: () => setAttempt((count) => count + 1) }} />;
  }
  if (!gameId || !state) return <GameLoading>{null}</GameLoading>;

  const press = () => playing && !state.fingerDown && games.holdFal(gameId, true);
  const lift = () => games.holdFal(gameId, false);
  const name = nameOf(other);
  return (
    <div data-testid="fal-pair" className="flex h-full flex-col text-white" style={nightStyle}>
      <FalBar title={playCopy.falWith(name)} subtitle={playing ? "هر دو با هم نگه دارید" : playCopy.waiting(other.username ? name : "")} dark onClose={onClose} />
      <div className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-5 pt-3">
        <Art height={200}>
          <At x={84} y={10} rotate={-4}><ClosedDivan width={132} height={168} /></At>
          <At x={206} y={40} rotate={16}><Nabat height={120} /></At>
          <Sparkle x={40} y={40} size={20} />
          <Sparkle x={250} y={170} color="#FFFFFF" size={16} />
        </Art>
        <div className="flex w-full justify-around pt-1.5">
          <Holder testId="fal-theirs" parts={other.avatar} name={name} progress={state.theirs.progress} line={playing ? state.theirLine : "هنوز نیومده"} />
          <Holder testId="fal-mine" parts={myFace} name="تو" progress={state.mine.progress} line={state.myLine(name)} />
        </div>
        <p className="text-center text-sm leading-[1.8] text-white/80">
          نیتتون رو یکی کنید. اگه یکی‌تون ول کنه،
          <br />
          از اول شروع می‌شه.
        </p>
      </div>
      <div className="flex shrink-0 justify-center pt-3 pb-[max(30px,env(safe-area-inset-bottom))]">
        <button
          type="button"
          data-testid="fal-pair-ring"
          aria-label="نگه دار"
          aria-describedby="fal-pair-hint"
          disabled={!playing}
          className={`touch-none select-none rounded-full outline-offset-4 [-webkit-touch-callout:none] ${playing ? "" : "opacity-50"}`}
          onPointerDown={(event) => (event.pointerType !== "mouse" || event.button === 0) && press()}
          onPointerUp={lift}
          onPointerCancel={lift}
          onPointerLeave={lift}
          onBlur={lift}
          onKeyDown={(event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            event.preventDefault();
            if (!event.repeat) press();
          }}
          onKeyUp={(event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            event.preventDefault();
            lift();
          }}
          onContextMenu={(event) => event.preventDefault()}
        >
          <FalRing progress={state.mine.progress} />
        </button>
        <span id="fal-pair-hint" className="sr-only">
          هم‌زمان با {name} نگه دار (با فاصله یا اینتر هم می‌شه)
        </span>
      </div>
    </div>
  );
}

/** A face inside its own ring, with the name and what the person is doing under it. */
function Holder({ testId, parts, name, progress, line }: { testId: string; parts: PersonShort["avatar"]; name: string; progress: number; line: string }) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  return (
    <div role="group" aria-label={`${name}، ${line}`} data-testid={testId} data-progress={progress.toFixed(2)} className="flex flex-col items-center gap-2">
      <span className="relative grid size-[108px] place-items-center">
        <svg aria-hidden width="108" height="108" viewBox="0 0 108 108" className="absolute inset-0">
          <circle cx="54" cy="54" r={radius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="8" />
          {progress > 0 && <circle cx="54" cy="54" r={radius} fill="none" stroke="#FFB703" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${circumference * progress} ${circumference}`} transform="rotate(-90 54 54)" />}
        </svg>
        <FacePerson parts={parts} size={80} />
      </span>
      <span className="text-[15px] font-bold">{name}</span>
      <span className="text-xs text-white/75">{line}</span>
      <span className="sr-only">{persianDigits(Math.round(progress * 100))}٪</span>
    </div>
  );
}
