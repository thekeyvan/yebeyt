"use client";

import { useEffect, useState } from "react";
import { falStoryFile, saveFile, shareFile } from "../../lib/fal/shareImage";
import { firstSentence } from "../../lib/fal/readings";
import { shareText } from "../../lib/fal/ghazal";
import { coupletKey } from "../../lib/reader/marks";
import { browserEnvironment, send } from "../../lib/reader/send";
import { useAccount } from "../account/AccountProvider";
import { useServices } from "../account/useServices";
import { Glyph, icons } from "../empty/art";
import { MoreIcon } from "../me/icons";
import { toast } from "../ui/Toast";
import { FalBar } from "./chrome";
import { FalSendSheet } from "./FalSendSheet";
import { useFalResult } from "./useFalResult";

/** The story card, small, tilted, with its white border: the same words as the picture (`FalStoryCard`), drawn in HTML. */
function Card({ couplet, sentence }: { couplet: { m1: string; m2: string }; sentence?: string }) {
  return (
    <div
      data-testid="fal-card"
      className="relative box-border flex h-[440px] w-[262px] -rotate-3 flex-col items-center gap-3 rounded-[28px] border-[6px] border-white px-[18px] pt-[26px] pb-5 text-white shadow-[0_12px_20px_rgba(20,17,43,0.26)]"
      style={{ backgroundColor: "#1C20B8", backgroundImage: "radial-gradient(rgba(255,255,255,0.16) 1.2px, transparent 1.2px)", backgroundSize: "14px 14px" }}
    >
      <span className="pt-1 font-title text-[20px] leading-[1.3]">فال من از حافظ</span>
      <p className="mt-[46px] w-full rounded-[18px] bg-white px-2.5 py-3.5 text-center font-poem text-sm leading-[2] text-ink">
        {couplet.m1}
        <br />
        {couplet.m2}
      </p>
      {sentence && <p className="text-center text-xs leading-[1.7] text-white/90">{sentence}</p>}
      <span className="mt-auto flex items-center gap-1.5 text-xs font-bold">
        <span className="flex gap-[3px]">
          <span className="h-[13px] w-[9px] rounded-[3px] border-2 border-white bg-lapis" />
          <span className="h-[13px] w-[9px] rounded-[3px] border-2 border-white bg-fire" />
        </span>
        yebeyt.com · یه بیت
      </span>
    </div>
  );
}

function Channel({ label, testId, fill, ink = "#FFFFFF", onClick, children }: { label: string; testId: string; fill: string; ink?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" data-testid={testId} onClick={onClick} className="flex flex-col items-center gap-1.5 text-xs font-bold text-ink">
      <span className="grid size-14 place-items-center rounded-full border-4 border-white shadow-[0_3px_10px_rgba(20,17,43,0.18)]" style={{ background: fill, color: ink }}>
        {children}
      </span>
      {label}
    </button>
  );
}

/** `FalShare` (Fal/FalShareScreen.swift): the card as a picture and the four ways to send it: استوری (the share sheet with the picture), پیام‌ها (a friend, asking for an account), ذخیره (a file) and بیشتر (the share sheet with the text). Never a name or a wish. */
export function FalShareScreen({ path }: { path: string }) {
  const { value } = useFalResult(path);
  const account = useAccount();
  const services = useServices();
  const [choosing, setChoosing] = useState(false);
  const [file, setFile] = useState<File>();
  const sentence = value?.reading ? firstSentence(value.reading) : undefined;

  // Drawn ahead of the tap: a share sheet must be opened inside the gesture, which drawing (it waits for the fonts) would outlast.
  useEffect(() => {
    if (!value) return;
    let current = true;
    void falStoryFile(value.first, sentence).then((made) => current && setFile(made), () => undefined);
    return () => {
      current = false;
    };
  }, [value, sentence]);

  return (
    <div data-testid="fal-share-screen" className="flex h-full flex-col">
      <FalBar title="کارتِ فالت" subtitle="اسم و نیتت روش نیست" />
      <div className="flex flex-1 items-center justify-center">{value && <Card couplet={value.first} sentence={sentence} />}</div>
      <div className="mx-5 mb-[max(30px,env(safe-area-inset-bottom))] grid grid-cols-4 gap-2 rounded-3xl bg-white px-2 py-4 shadow-[0_3px_12px_rgba(20,17,43,0.08)]">
        <Channel label="استوری" testId="fal-channel-story" fill="#FF3D8B" onClick={() => file && void shareFile(file)}>
          <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.6" /></svg>
        </Channel>
        <Channel label="پیام‌ها" testId="fal-channel-messages" fill="#2F35F5" onClick={() => account.require("messages", () => setChoosing(true))}>
          <Glyph path={icons.plane} size={24} color="currentColor" width={2.2} />
        </Channel>
        <Channel label="ذخیره" testId="fal-channel-save" fill="#14112B" onClick={() => file && (saveFile(file), toast("ذخیره شد"))}>
          <Glyph path="M12 4v11M7 10.5l5 5 5-5M5 20h14" size={24} color="currentColor" width={2.2} />
        </Channel>
        <Channel label="بیشتر" testId="fal-channel-more" fill="#FFFFFF" ink="#14112B" onClick={() => value && void send(shareText(value), browserEnvironment(), () => toast("کپی شد"))}>
          <MoreIcon size={24} />
        </Channel>
      </div>
      {services && <FalSendSheet services={services} couplet={coupletKey(path, 0)} open={choosing} close={() => setChoosing(false)} />}
    </div>
  );
}
