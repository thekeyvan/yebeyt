"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn";
import { channels, shareUrl, type Channel, type SharePayload } from "../../lib/me/invite";
import { usePress } from "../../lib/motion";
import { trackEvent } from "../../lib/stats";
import { browserEnvironment, copy, send } from "../../lib/reader/send";
import { LinkIcon, MoreIcon, SmsIcon, WhatsAppIcon } from "../me/icons";
import { MessagesIcon } from "../ui/icons";
import { toast } from "../ui/Toast";

const icons: Record<Channel["id"], (size: number) => ReactNode> = {
  sms: (size) => <SmsIcon size={size} lineWidth={2.2} />,
  telegram: (size) => <MessagesIcon size={size} lineWidth={2.2} />,
  whatsapp: (size) => <WhatsAppIcon size={size} lineWidth={2.2} />,
};

function Action({ title, id, lapis, labelled, disabled, onPress, children }: { title: string; id: string; lapis?: boolean; labelled: boolean; disabled: boolean; onPress: () => void; children: ReactNode }) {
  const press = usePress();
  return (
    <motion.button type="button" {...press} aria-label={title} data-testid={id} disabled={disabled} onClick={onPress} className={cn("flex flex-col items-center gap-[5px] disabled:opacity-50", labelled && "flex-1")}>
      <span className={cn("grid place-items-center rounded-full shadow-[0_2px_8px_rgba(20,17,43,0.1)]", labelled ? "size-[50px]" : "size-10", lapis ? "bg-lapis text-white" : "bg-white text-ink")}>{children}</span>
      {labelled && <span className="text-[11px] font-medium text-ink">{title}</span>}
    </motion.button>
  );
}

/**
 * The ways to send a link: پیامک, تلگرام, واتس‌اپ, کپی لینک, بیشتر (Me/Invite/ShareRow.swift without «استوری»). They share the `payload` in the press itself, never after
 * a wait: a browser drops the user gesture when the share, the copy or the messenger's page comes after the game or the challenge was made. So a link that is not made yet
 * has «لینک رو بساز» (`make` makes it, and `payload` comes with it) and one that is made elsewhere has the buttons off until it is there.
 * `labelled` is the wide row with a name under each; otherwise the compact row of the lobby. `counts` names the usage event a press is (a challenge's link; the stats never see the link).
 */
export function ShareLinks({ payload, make, labelled = false, counts }: { payload: SharePayload | undefined; make?: () => Promise<void>; labelled?: boolean; counts?: "challenge-shared" }) {
  if (!payload && make) return <MakeLink make={make} />;
  const copied = () => toast("کپی شد");
  const run = (perform: (payload: SharePayload) => void) => () => {
    if (!payload) return;
    if (counts) trackEvent(counts);
    perform(payload);
  };
  const icon = labelled ? 22 : 18;
  const disabled = !payload;
  return (
    <div className="flex items-start gap-2.5" data-testid="share-links">
      {channels.map((channel) => (
        <Action
          key={channel.id}
          title={channel.title}
          id={`channel-${channel.id}`}
          labelled={labelled}
          disabled={disabled}
          onPress={run((now) => {
            const address = shareUrl(channel, now);
            if (channel.id === "sms") window.location.assign(address);
            else window.open(address, "_blank", "noopener");
          })}
        >
          {icons[channel.id](icon)}
        </Action>
      ))}
      <Action title="کپی لینک" id="copy-link" lapis labelled={labelled} disabled={disabled} onPress={run((now) => void copy(now.url, browserEnvironment(), copied))}>
        <LinkIcon size={icon} lineWidth={2.2} />
      </Action>
      <Action title="بیشتر" id="more" labelled={labelled} disabled={disabled} onPress={run((now) => void send(now.text, browserEnvironment(), copied))}>
        <MoreIcon size={icon} lineWidth={2.2} />
      </Action>
    </div>
  );
}

/** «لینک رو بساز»: one press makes the game, and the row then has the buttons. */
function MakeLink({ make }: { make: () => Promise<void> }) {
  const [making, setMaking] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  async function press() {
    if (making) return;
    setMaking(true);
    try {
      await make();
    } finally {
      if (alive.current) setMaking(false);
    }
  }
  return (
    <button
      type="button"
      data-testid="make-link"
      disabled={making}
      onClick={() => void press()}
      className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-full bg-white px-4 text-[13px] font-bold text-lapis shadow-[0_2px_8px_rgba(20,17,43,0.1)] disabled:opacity-50"
    >
      <LinkIcon size={16} lineWidth={2.2} />
      لینک رو بساز
    </button>
  );
}
