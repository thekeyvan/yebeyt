"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Services } from "../../lib/account/services";
import { useStore } from "../../lib/library/browser";
import { markSeen, showsVisibilityCard } from "../../lib/me/visibilityCard";
import { Disc, Glyph, icons } from "../empty/art";
import { MeCard } from "./chrome";

/**
 * The one-time card on the من tab for an account made before public pages: its page can be public. «ببین» opens حریم خصوصی; «بعداً» closes it for good. It shows once
 * per account, and never after a page was chosen in onboarding (Me/Profile/VisibilityCard.swift).
 */
export function VisibilityCard({ services }: { services: Services }) {
  const router = useRouter();
  const user = useStore(services.session)?.user;
  // What the browser keeps is read when the screen is drawn; an answer given now hides the card without reading again.
  const [answered, setAnswered] = useState(false);
  if (answered || !user || !showsVisibilityCard(localStorage, user)) return null;
  const answer = () => {
    markSeen(localStorage, user.id);
    setAnswered(true);
  };
  return (
    <MeCard data-testid="visibility-card" className="flex items-center gap-3 px-3.5 pt-3.5 pb-2.5 shadow-[0_3px_6px_rgba(20,17,43,0.08)]">
      <Disc size={46} fill="#2F35F5" border={3}>
        <Glyph path={icons.globe} size={22} width={2.2} />
      </Disc>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h2 className="text-[15px] font-bold text-ink">صفحه‌ت می‌تونه عمومی باشه</h2>
        <p className="text-xs leading-[1.9] text-muted">الان فقط دوستات صفحه‌ت رو می‌بینن. اگه عمومیش کنی، بقیه هم می‌تونن ببیننش و دنبالت کنن.</p>
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          data-testid="visibility-card-open"
          onClick={() => {
            answer();
            router.push("/me/privacy");
          }}
          className="h-9 rounded-full bg-lapis px-3.5 text-[13px] font-bold text-white"
        >
          ببین
        </button>
        <button type="button" data-testid="visibility-card-close" onClick={answer} className="min-h-8 min-w-11 text-xs font-bold text-muted">
          بعداً
        </button>
      </div>
    </MeCard>
  );
}
