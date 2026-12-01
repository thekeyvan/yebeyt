"use client";

import { useEffect, useState } from "react";
import type { Visibility } from "../../lib/account/api";
import type { Services } from "../../lib/account/services";
import type { Audience, Settings } from "../../lib/me/privacy";
import { useStore } from "../../lib/library/browser";
import { statsQueue } from "../../lib/stats";
import { Screen } from "../shell/Screen";
import { Segmented, type SegmentOption } from "../ui/Segmented";
import { MeCard, MeHeader, RowsCard, SwitchRow } from "./chrome";
import { LockIcon } from "./icons";
import { WithServices } from "./WithServices";

const everyoneFriendsMe: SegmentOption<Audience>[] = [
  { value: "everyone", label: "همه" },
  { value: "friends", label: "دوستام" },
  { value: "me", label: "فقط خودم" },
];
const publicOrPrivate: SegmentOption<Visibility>[] = [
  { value: "public", label: "عمومی" },
  { value: "private", label: "خصوصی" },
];
const allOrFriends: SegmentOption<"all" | "friends">[] = [
  { value: "all", label: "همه" },
  { value: "friends", label: "دوستا" },
];

/** A row with the setting's name and its choices as a pill control (the first at the start). */
function Choice<Value extends string>({ title, value, onChange, options, id }: { title: string; value: Value; onChange: (value: Value) => void; options: SegmentOption<Value>[]; id: string }) {
  return (
    <div data-testid={`privacy-${id}`} className="flex items-center gap-2.5 py-3">
      <span className="min-w-0 flex-1 text-sm font-medium leading-[1.7] text-ink">{title}</span>
      <Segmented value={value} onValueChange={onChange} options={options} label={title} look="paper" />
    </div>
  );
}

/** A row of three: همه · دوستام · فقط خودم, with its title and a line under it, the control across the card. */
function AudienceRow({ title, note, field, value, onChange, id }: { title: string; note: string; field: keyof Settings; value: Audience; onChange: (field: keyof Settings, value: Audience) => void; id: string }) {
  return (
    <div data-testid={`privacy-${id}`} className="flex flex-col gap-2 py-3">
      <span className="flex flex-col">
        <span className="text-sm font-bold text-ink">{title}</span>
        <span className="text-xs text-muted">{note}</span>
      </span>
      <Segmented value={value} onValueChange={(next) => onChange(field, next)} options={everyoneFriendsMe} label={title} look="divan" />
    </div>
  );
}

/** «صفحه‌ی من»: عمومی or خصوصی, and what each means. The three rows under it keep their own settings. */
function PageCard({ services }: { services: Services }) {
  const visibility = useStore(services.session)?.user?.visibility;
  const [error, setError] = useState<string | null>(null);
  if (!visibility) return null;
  return (
    <MeCard data-testid="privacy-page" className="flex flex-col gap-2.5 px-4 py-3.5">
      <h2 className="font-title text-[22px] leading-[1.3] text-ink">صفحه‌ی من</h2>
      <Segmented value={visibility} onValueChange={(next) => void services.account.setVisibility(next).then(setError)} options={publicOrPrivate} label="صفحه‌ی من" look="divan" />
      <p data-testid="privacy-visibility-note" className="text-[12.5px] leading-[2] text-muted">
        عمومی: هر کسی صفحه‌ت رو می‌بینه و دنبالت می‌کنه. خصوصی: فقط دوستات؛ بقیه درخواست می‌دن. کسی که خصوصی بشی و دنبالت می‌کرد ولی دوستت نیست، دیگه نمی‌بینه.
      </p>
      {error && <p className="text-xs font-medium text-fire">{error}</p>}
    </MeCard>
  );
}

/** «آمار استفاده»: the usage counter's switch (`lib/stats`). It lives in this browser only, works for a guest too, and is never sent to the server's settings. */
function StatsSwitch() {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(statsQueue().enabled), []);
  return (
    <SwitchRow
      title="آمار استفاده"
      note="فقط اینکه کدوم صفحه‌ها و بازی‌ها استفاده می‌شن، بدون اسم، متن یا هر چیزی که تو رو بشناسونه."
      on={on}
      onChange={(next) => {
        statsQueue().setEnabled(next);
        setOn(next);
      }}
      testId="privacy-stats"
    />
  );
}

/** حریم خصوصی: who sees what and who may reach me. Kept in this browser and, with an account, on the server (Me/Privacy/PrivacyScreen.swift). */
export function PrivacyScreen() {
  return <WithServices>{(services) => <Privacy services={services} />}</WithServices>;
}

function Privacy({ services }: { services: Services }) {
  const { privacy } = services;
  const settings = useStore(privacy) ?? privacy.settings;
  const set = privacy.change.bind(privacy) as <Field extends keyof Settings>(field: Field, value: Settings[Field]) => void;
  // The settings of the account come down when the screen opens, once the session is known (the page may have opened on this screen).
  useEffect(() => void services.session.restore().then(() => privacy.refresh()), [services, privacy]);

  return (
    <Screen header={<MeHeader title="حریم خصوصی" subtitle="خودت انتخاب کن کی چی ببینه." />}>
      <div className="flex flex-col gap-3.5">
        <PageCard services={services} />
        <RowsCard>
          <AudienceRow title="بیت‌هایی که پسندیدم و بازنشر کردم" note="توی صفحه‌م و «تازه‌ها»ی بقیه" field="reactionsAudience" value={settings.reactionsAudience} onChange={set} id="reactions" />
          <AudienceRow title="معمای امروزم" note="حل کردم یا نه، با چند فرصت" field="dailyAudience" value={settings.dailyAudience} onChange={set} id="daily" />
          <AudienceRow title="دیوانم" note="بیت‌هایی که نگه داشتم" field="keptAudience" value={settings.keptAudience} onChange={set} id="kept" />
          <SwitchRow title="با ایمیلم پیدام کنن" note="کسی که ایمیلت توی مخاطباتشه، تو رو توی یه بیت می‌بینه. ایمیلت به هیچ‌کس نشون داده نمی‌شه." on={settings.findableByEmail} onChange={(on) => set("findableByEmail", on)} testId="privacy-email" />
        </RowsCard>
        <RowsCard title="دوستات چی ببینن">
          <SwitchRow title="آنلاین بودنم" on={settings.showOnline} onChange={(on) => set("showOnline", on)} testId="privacy-online" />
          <SwitchRow title="اسمم توی رده‌بندیِ همه" note="توی لیگ خودت همیشه دیده می‌شی" on={settings.inGlobalLeaderboard} onChange={(on) => set("inGlobalLeaderboard", on)} testId="privacy-leaderboard" />
        </RowsCard>
        <RowsCard title="کی می‌تونه…">
          <Choice title="بهم پیام بده" value={settings.messagesFrom} onChange={(value) => set("messagesFrom", value)} options={allOrFriends} id="messages" />
          <Choice title="دعوتم کنه به بازی" value={settings.gameInvitesFrom} onChange={(value) => set("gameInvitesFrom", value)} options={allOrFriends} id="invites" />
        </RowsCard>
        <RowsCard title="بازنشر">
          <SwitchRow title="دوستام بتونن بیت‌هایی که می‌فرستم رو بازنشر کنن" on={settings.allowReposts} onChange={(on) => set("allowReposts", on)} testId="privacy-reposts" />
        </RowsCard>
        <RowsCard>
          <StatsSwitch />
        </RowsCard>
        <MeCard className="flex items-center gap-3 px-4 py-3.5">
          <span aria-hidden className="grid size-10 shrink-0 -rotate-[8deg] place-items-center rounded-full border-[3px] border-white bg-amber text-ink shadow-[0_2px_6px_rgba(20,17,43,0.22)]">
            <LockIcon size={18} lineWidth={2.4} />
          </span>
          <p className="text-[13px] leading-[2] text-ink">بیت‌هایی که نگه می‌داری رو فقط دوستات می‌بینن، اگه بخوای.</p>
        </MeCard>
      </div>
    </Screen>
  );
}
