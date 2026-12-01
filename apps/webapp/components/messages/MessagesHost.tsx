"use client";

import { useEffect, useRef } from "react";
import type { Services } from "../../lib/account/services";
import { devPagesEnabled } from "../../lib/dev";
import { useStore } from "../../lib/library/browser";
import { toast } from "../ui/Toast";

/** How long the page may be hidden before its socket is closed: a quick look at another tab keeps it. */
const hiddenMs = 60_000;

/**
 * Keeps the one live socket of this tab (`/v1/live`) open while someone is signed in and the page is in front, closes it after the page has been hidden a while
 * and when they sign out, and forgets the chats then (the phone's `MessagesCenter.setActive`, in RootView). One socket per tab: it lives in the center, which is made once.
 */
export function MessagesHost({ services }: { services: Services }) {
  const { session, messages, games } = services;
  const state = useStore(session);
  const status = state?.status;
  const signedIn = status === "in";
  // A session that moves to another account (a link that switched) keeps "in", and the empty account's socket was closed for having no username (4403) and stays stopped:
  // the socket is restarted when the account or the username changes, and the chats of the old account are forgotten when the account changes.
  const userId = state?.user?.id;
  const hasUsername = Boolean(state?.user?.username);
  const lastUser = useRef<string | undefined>(undefined);

  useEffect(() => {
    messages.onToast = toast;
    games.toast = toast;
    return () => {
      messages.onToast = undefined;
      games.toast = undefined;
    };
  }, [messages, games]);

  // In a debug build `sessionStorage.beytDivanSheet = "1"` opens the sheet of «به دیوان مشترک» for a Hafez couplet once someone is signed in (the phone's `-beytDivanSheet 1`).
  useEffect(() => {
    if (signedIn && devPagesEnabled() && sessionStorage.getItem("beytDivanSheet") === "1") messages.askSharedDivan({ key: "/hafez/ghazal/sh8#4" });
  }, [messages, signedIn]);

  useEffect(() => {
    if (!signedIn) {
      // Only a person known to be signed out forgets the chats: while the session is still being asked about, a chat on screen has what was typed in it.
      if (status === "guest") {
        lastUser.current = undefined;
        messages.reset();
        games.reset();
      }
      return;
    }
    if (lastUser.current !== undefined && userId !== undefined && lastUser.current !== userId) {
      messages.reset();
      games.reset();
    }
    if (userId !== undefined) lastUser.current = userId;
    let away: ReturnType<typeof setTimeout> | undefined;
    const change = () => {
      clearTimeout(away);
      if (document.visibilityState === "visible") messages.setActive(true);
      else away = setTimeout(() => messages.setActive(false), hiddenMs);
    };
    change();
    document.addEventListener("visibilitychange", change);
    return () => {
      clearTimeout(away);
      document.removeEventListener("visibilitychange", change);
      messages.setActive(false);
    };
  }, [messages, games, status, userId, hasUsername]);

  return null;
}
