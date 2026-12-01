"use client";

import { useEffect, useState } from "react";
import type { Services } from "../../lib/account/services";
import type { JoinFailure } from "../../lib/play/friendGames";
import { openedGameURL } from "../../lib/play/linkTarget";
import { ChallengeGoneArt, icons, OfflineArt } from "../empty/art";
import { GameEmpty, GameLoading } from "../games/chrome";
import { useReplace } from "./useReplace";
import { useSignedInServices } from "./useGuarded";

/**
 * A game's link, `yebeyt.com/g/<code>` opened here («روی وب باز کن», or a link in a chat): a guest gets the gate; then the seat is taken by the code and the game opens
 * in the link's place (مشاعره, رودررو or the فال دونفره). A game that is over or never was, or one somebody joined first, says so.
 */
export function GameLinkScreen({ code }: { code: string }) {
  const services = useSignedInServices();
  return services ? <Join services={services} code={code} /> : <GameLoading>{null}</GameLoading>;
}

function Join({ services, code }: { services: Services; code: string }) {
  const replace = useReplace();
  const [failure, setFailure] = useState<JoinFailure>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setFailure(undefined);
    void services.games.joinByCode(code).then((joined) => {
      if (!current) return;
      if ("game" in joined) replace(openedGameURL(joined.game));
      else setFailure(joined.failure);
    });
    return () => {
      current = false;
    };
  }, [services, code, attempt]);

  if (failure === "offline") {
    return <GameEmpty title="نرسید" message="اینترنت نیست یا بازی الان باز نشد. یه بار دیگه امتحان کن." picture={<OfflineArt />} action={{ label: "دوباره", icon: icons.refresh, onClick: () => setAttempt((count) => count + 1) }} />;
  }
  if (failure === "full") {
    return <GameEmpty title="یکی دیگه زودتر اومده" message="این بازی دو نفره‌ست و جاش پر شده. می‌تونی یه بازی تازه بسازی." action={{ label: "بازی با دوست", href: "/games/lobby" }} link={{ label: "برو به بازی‌ها", href: "/games" }} picture={<ChallengeGoneArt />} />;
  }
  if (failure === "gone") {
    return <GameEmpty title="این بازی پیدا نشد یا تموم شده" message="بازی‌ها یه مدتی باز می‌مونن. شاید هم لینکش کامل نرسیده." action={{ label: "برو به بازی‌ها", href: "/games" }} picture={<ChallengeGoneArt />} />;
  }
  return <GameLoading>{null}</GameLoading>;
}
