import { devPagesEnabled } from "../dev";
import type { LiveSocketFactory } from "./liveConnection";
import { conversationId } from "./debugIds";

/** The real socket: the browser's `WebSocket`. A close without a code the server gave (1005, 1006) is a lost socket. */
const browserSockets: LiveSocketFactory = {
  open(url, handlers) {
    const socket = new WebSocket(url);
    socket.onopen = () => handlers.open();
    socket.onmessage = (event) => typeof event.data === "string" && handlers.frame(event.data);
    socket.onclose = (event) => handlers.close(event.code >= 4000 ? event.code : undefined);
    return { send: (text) => socket.send(text), close: () => socket.close() };
  },
};

/** The other player of a فال دونفره in the fake socket: Aryan in the invitation he sent (`fal2`), else Sara. */
const falOther = (gameId: string): string => (gameId === "fal2" ? "aryan" : "sara.ghazal");

/**
 * The other player's side of a فال دونفره, over the fake socket (the phone's `FalStub`): she holds half a second after I do and keeps holding until I let go; when both have
 * held for two seconds the divan opens (`fal.opened`, and the `fal` message in that chat). The page tells the debug server what opened (`sessionStorage.beytFalOpened`,
 * sent as a header with its next calls), so the game and the chat have it when they are read.
 */
function falPlayer(frame: (text: string) => void) {
  let touch = 0;
  let otherHolds = false;
  return (text: string) => {
    let sent: { type?: unknown; gameId?: unknown; holding?: unknown };
    try {
      sent = JSON.parse(text);
    } catch {
      return;
    }
    if (sent.type !== "fal.hold" || typeof sent.gameId !== "string" || typeof sent.holding !== "boolean") return;
    const { gameId } = sent;
    const other = falOther(gameId);
    const mine = ++touch;
    if (sent.holding) {
      setTimeout(() => {
        if (touch !== mine) return;
        otherHolds = true;
        frame(JSON.stringify({ type: "fal.hold", gameId, user: other, holding: true, since: new Date().toISOString() }));
        setTimeout(() => {
          if (touch !== mine) return; // I let go meanwhile
          const path = sessionStorage.getItem("beytFalPoem") ? `/hafez/ghazal/sh${sessionStorage.getItem("beytFalPoem")}` : "/hafez/ghazal/sh255";
          sessionStorage.setItem("beytFalOpened", `${gameId}|${other}|${path}`);
          frame(JSON.stringify({ type: "fal.opened", gameId, path }));
          frame(JSON.stringify({ type: "message", message: { id: `fal-${gameId}`, conversationId: conversationId(other), kind: "fal", fromMe: false, text: null, key: null, note: null, payload: { event: "fal", gameId, path }, deleted: false, createdAt: new Date().toISOString() } }));
        }, 2000);
      }, 500);
    } else if (otherHolds) {
      frame(JSON.stringify({ type: "fal.reset", gameId }));
      setTimeout(() => {
        if (touch !== mine) return;
        otherHolds = false;
        frame(JSON.stringify({ type: "fal.hold", gameId, user: other, holding: false, since: new Date().toISOString() }));
      }, 150);
    }
  };
}

/** The fake socket of `sessionStorage.beytLive = "1"` (the phone's `-beytLive 1`): ready at once, a message from Sara a moment later, and the other player of a فال دونفره. */
const debugSockets: LiveSocketFactory = {
  open(_url, handlers) {
    setTimeout(() => {
      handlers.open();
      handlers.frame('{"type":"ready"}');
      setTimeout(() => handlers.frame(JSON.stringify({ type: "message", message: { id: "live1", conversationId: conversationId("sara.ghazal"), kind: "text", fromMe: false, text: "یه پیام زنده از سارا", key: null, note: null, payload: null, deleted: false, createdAt: new Date().toISOString() } })), 1500);
    });
    return { send: falPlayer(handlers.frame), close: () => {} };
  },
};

/** The socket of this page: the browser's, or in a debug build the fake one when `beytLive` is set. */
export const liveSockets: LiveSocketFactory = { open: (url, handlers) => (devPagesEnabled() && sessionStorage.getItem("beytLive") === "1" ? debugSockets : browserSockets).open(url, handlers) };
