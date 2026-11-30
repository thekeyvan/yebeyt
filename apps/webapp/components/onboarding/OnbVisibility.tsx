"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Visibility } from "../../lib/account/api";
import type { Services } from "../../lib/account/services";
import { markSeen } from "../../lib/me/visibilityCard";
import type { OnboardingModel } from "../../lib/onboarding/model";
import { Disc, Glyph, icons } from "../empty/art";
import { CheckIcon } from "../ui/icons";
import { OnbButton, OnbHeading, OnbScreen, OnbTopBar } from "./chrome";

type Line = [gives: boolean, text: string];

/** One of the two cards: its disc and name, the radio, and what it means (✓ for what it gives, – for what stays). */
function Option({ value, on, choose, title, disc, tag, lines }: { value: Visibility; on: boolean; choose: () => void; title: string; disc: ReactNode; tag?: string; lines: Line[] }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={choose}
      data-testid={`onb-visibility-${value}`}
      className={`flex flex-col gap-2.5 rounded-[26px] bg-white px-4 py-3.5 text-start shadow-[0_6px_11px_rgba(20,17,43,0.08)] ${on ? "outline-4 -outline-offset-4 outline-lapis outline" : ""}`}
    >
      <span className="flex items-center gap-3">
        {disc}
        <span className="flex-1 pt-[3px] font-title text-2xl leading-[1.3] text-ink">{title}</span>
        {tag && <span className="rounded-full bg-amber px-2.5 py-[3px] text-[11px] font-bold text-ink">{tag}</span>}
        <span aria-hidden className={`grid size-[26px] place-items-center rounded-full border-[3px] text-white ${on ? "border-lapis bg-lapis" : "border-ring"}`}>
          {on && <CheckIcon size={14} lineWidth={3.2} />}
        </span>
      </span>
      {lines.map(([gives, text]) => (
        <span key={text} className="flex items-baseline gap-2 text-[13px]">
          <span aria-hidden className={`font-bold ${gives ? "text-green" : "text-muted"}`}>
            {gives ? "✓" : "–"}
          </span>
          <span className={gives ? "text-ink" : "text-muted"}>{text}</span>
        </span>
      ))}
    </button>
  );
}

/**
 * OnbVisibility: «کی صفحه‌ت رو ببینه؟». عمومی is chosen already («پیشنهاد ما»), «بعدی» sends the choice, and there is no «رد شو»: everyone sees that there is a
 * choice. A public page also shows likes and daily results to everyone (the divan stays as it was) (Onboarding/OnbVisibilityView.swift).
 */
export function OnbVisibility({ onboarding, services }: { onboarding: OnboardingModel; services: Services }) {
  const { account, privacy, session } = services;
  const [choice, setChoice] = useState<Visibility>("public");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);

  async function save() {
    setSaving(true);
    setError(undefined);
    const failed = await account.setVisibility(choice);
    if (!alive.current) return;
    setSaving(false);
    if (failed) return setError(failed);
    if (choice === "public") privacy.showPublicActivity(); // «بیت‌هات توی «تازه‌ها»ی بقیه هم میاد»
    if (session.user) markSeen(localStorage, session.user.id); // they chose: no card later
    onboarding.next();
  }

  return (
    <OnbScreen
      step="visibility"
      header={<OnbTopBar step="visibility" />}
      footer={
        <div className="flex flex-col gap-1.5">
          {error && (
            <p data-testid="onb-visibility-error" className="text-center text-xs font-medium text-fire">
              {error}
            </p>
          )}
          <OnbButton disabled={saving} onClick={() => void save()} testId="onb-next">
            بعدی
          </OnbButton>
        </div>
      }
    >
      {(compact) => (
        <div role="radiogroup" aria-label="کی صفحه‌ت رو ببینه؟" className={`flex flex-col ${compact ? "gap-2.5" : "gap-4"}`}>
          <OnbHeading title="کی صفحه‌ت رو ببینه؟" text="صفحه‌ت یعنی اسم و چهره‌ت، بیت‌هایی که پسندیدی یا بازنشر کردی، و معمای امروزت. دیوانت جداست و پیش‌فرضش فقط دوستاتن." />
          <Option
            value="public"
            on={choice === "public"}
            choose={() => setChoice("public")}
            title="عمومی"
            tag="پیشنهاد ما"
            disc={<Disc size={44} fill="#2F35F5" border={3}><Glyph path={icons.globe} size={20} width={2.2} /></Disc>}
            lines={[
              [true, "هر کسی صفحه‌ت رو می‌بینه و می‌تونه دنبالت کنه"],
              [true, "بیت‌هات توی «تازه‌ها»ی بقیه هم میاد"],
              [false, "پیام و بازی همچنان فقط با دوستات"],
            ]}
          />
          <Option
            value="private"
            on={choice === "private"}
            choose={() => setChoice("private")}
            title="خصوصی"
            disc={<Disc size={44} fill="#14112B" border={3}><Glyph path={icons.lock} size={20} width={2.2} /></Disc>}
            lines={[
              [true, "فقط دوستات صفحه‌ت رو می‌بینن"],
              [false, "هر کی بخواد، اول درخواست دوستی می‌ده"],
            ]}
          />
          <p className="text-center text-xs text-[#8A8698]">هر وقت خواستی توی «حریم خصوصی» عوضش کن.</p>
        </div>
      )}
    </OnbScreen>
  );
}
