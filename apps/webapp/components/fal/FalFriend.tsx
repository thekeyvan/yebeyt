"use client";

import { useEffect, useState } from "react";
import type { Services } from "../../lib/account/services";
import { FalFriendModel } from "../../lib/fal/friendModel";
import { feedbackPrivate } from "../../lib/feedbackPrivate";
import { nameOf, type PersonShort } from "../../lib/friends/models";
import { useStore } from "../../lib/library/browser";
import { cn } from "../../lib/cn";
import { playCopy } from "../../lib/play/copy";
import type { FriendGame } from "../../lib/play/models";
import { Glyph, icons } from "../empty/art";
import { EmptyCard } from "../empty/EmptyState";
import { FacePerson } from "../friends/FacePerson";
import { Busy } from "../friends/chrome";
import { BigButton } from "../games/chrome";
import { ShareLinks } from "../play/ShareLinks";
import { CheckIcon, ExploreIcon } from "../ui/icons";
import { toast } from "../ui/Toast";
import { Nabat } from "./art";
import { FalBar } from "./chrome";

/**
 * `FalFriend` (Fal/FalFriendScreen.swift): who to take the fal with. My friends who can play, one chosen with «دعوت کن» (the game is made for them and they get the
 * invitation in the chat), and for someone without the app a link game to share. A guest is asked for an account before this opens (by the intro's button).
 */
export function FalFriend({ services, onClose, onInvite, onWait }: { services: Services; onClose: () => void; onInvite: (friend: PersonShort) => void; onWait: (game: FriendGame) => void }) {
  const [model] = useState(() => new FalFriendModel(services.api));
  const { phase, people, query, selected } = useStore(model)!;
  const [linkGame, setLinkGame] = useState<FriendGame>();
  const [showsLink, setShowsLink] = useState(false);
  const [making, setMaking] = useState(false);
  useEffect(() => void model.load(), [model]);
  const visible = model.visible;

  /** A tap on a way to share makes the game first (the link has its code); the next taps share the same one. */
  async function prepareShare() {
    if (making) return undefined;
    setMaking(true);
    try {
      const game = linkGame ?? (await services.games.createFal());
      setLinkGame(game);
      const url = `https://${playCopy.gameLink(game.code)}`;
      return { text: playCopy.falShare(url), url };
    } catch (error) {
      toast(playCopy.gameError(error));
      return undefined;
    } finally {
      setMaking(false);
    }
  }

  return (
    <div data-testid="fal-friend" className="flex h-full flex-col">
      <FalBar title="فال با یه دوست" subtitle="یه نیت مشترک، یه غزل برای هر دو" onClose={onClose} />
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pt-3.5 pb-3">
        <div className="flex items-center gap-3 rounded-[22px] bg-white p-3.5 shadow-[0_2px_8px_rgba(20,17,43,0.06)]">
          <Nabat height={70} />
          <p className="text-[13px] leading-[1.8] text-[#4A4660]">با دوستت یه نیت مشترک بکنید. وقتی هر دو انگشتتون رو نگه دارید، دیوان برای هر دوتون با هم باز می‌شه.</p>
        </div>
        {phase === "loading" && <Busy />}
        {phase === "failed" && <EmptyCard title="نرسید" message="دوستات الان نیومدن. یه بار دیگه امتحان کن." action={{ label: "دوباره", onClick: () => void model.load() }} />}
        {phase === "loaded" && people.length === 0 && <EmptyCard title="هنوز دوستی نداری که بشه باهاش فال گرفت" message="لینک رو بفرست. دوستت بدون اپ هم می‌تونه بیاد." />}
        {phase === "loaded" && people.length > 0 && (
          <>
            <label className="flex h-[46px] items-center gap-2.5 rounded-2xl bg-white px-4">
              <span className="text-[#4A4660]">
                <ExploreIcon size={18} lineWidth={2.2} />
              </span>
              <input
                type="search"
                {...feedbackPrivate}
                data-testid="fal-friend-search"
                value={query}
                onChange={(event) => model.setQuery(event.target.value)}
                placeholder="بین دوستات بگرد"
                aria-label="بین دوستات بگرد"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-[#8A8698] [&::-webkit-search-cancel-button]:hidden"
              />
            </label>
            {visible.length === 0 ? (
              <p className="pt-2 text-center text-[13px] text-muted">کسی با این اسم بین دوستات نیست.</p>
            ) : (
              <ul className="rounded-3xl bg-white px-3.5 py-1.5 shadow-[0_3px_12px_rgba(20,17,43,0.06)]">
                {visible.map((person) => (
                  <li key={person.username} className="border-b-2 border-dashed border-[#ECE9F1] last:border-b-0">
                    <Row person={person} on={selected === person.username} toggle={() => model.toggle(person.username)} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <div className="flex flex-col items-center gap-2.5">
          <button type="button" data-testid="fal-link" aria-expanded={showsLink} onClick={() => setShowsLink(!showsLink)} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-bold text-lapis">
            <Glyph path={icons.link} size={18} color="currentColor" width={2.2} />
            دوستت اپ رو نداره؟ لینک بفرست
          </button>
          {showsLink && <ShareLinks prepare={prepareShare} />}
          {showsLink && linkGame && (
            <button type="button" data-testid="fal-wait-link" onClick={() => onWait(linkGame)} className="min-h-8 text-sm font-bold text-lapis">
              منتظرش می‌مونم
            </button>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2.5 px-5 pt-1 pb-[max(30px,env(safe-area-inset-bottom))]">
        <BigButton compact disabled={!model.chosen} data-testid="fal-invite" onClick={() => model.chosen && onInvite(model.chosen)}>
          دعوت کن
        </BigButton>
        <p className="text-center text-xs text-[#8A8698]">فال با دوست حساب لازم داره.</p>
      </div>
    </div>
  );
}

function Row({ person, on, toggle }: { person: PersonShort; on: boolean; toggle: () => void }) {
  return (
    <button type="button" aria-pressed={on} data-testid={`fal-friend-${person.username}`} onClick={toggle} className="flex w-full items-center gap-3 px-1 py-2.5 text-start">
      <FacePerson parts={person.avatar} size={48} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-bold text-ink">{nameOf(person)}</span>
        <span dir="ltr" className="text-start text-xs text-[#8A8698]">
          @{person.username}
        </span>
      </span>
      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-[3px]", on ? "border-white bg-lapis text-white shadow-[0_1px_3px_rgba(20,17,43,0.18)]" : "border-[#DAD6E2]")}>{on && <CheckIcon size={14} lineWidth={3.4} />}</span>
    </button>
  );
}
