import { eq, inArray } from "drizzle-orm";
import { APNS_TOPIC, createHttp2Transport, createJwtSource, type ApnsTransport } from "./apns.js";
import { deviceTokens, users } from "./db/schema.js";
import type { Deps } from "./deps.js";
import { unreadTotals } from "./messaging.js";

/** Where a tap on the notification goes (the `yb` object of the payload; the phone's `PushRoute`). */
export type PushRoute = { kind: "requests" } | { kind: "chat"; username: string } | { kind: "game"; gameId: string; gameKind: string; username?: string };
/** What a push says. It never carries the text of a message. */
export type PushNotice = { title: string; body: string; route: PushRoute };

const GAME_NAMES: Record<string, string> = { mosh: "مشاعره", duel: "رودررو", fal: "فال دونفره" };
const APP = "یه بیت";

export const notices = {
  /** A text or a couplet; the title is the sender's name. */
  message: (name: string, username: string, kind: "text" | "couplet"): PushNotice => ({ title: name, body: kind === "couplet" ? "یه بیت فرستاد" : "پیام تازه", route: { kind: "chat", username } }),
  friendRequest: (name: string): PushNotice => ({ title: APP, body: `${name} می‌خواد دوستت باشه`, route: { kind: "requests" } }),
  friendAccepted: (name: string, username: string): PushNotice => ({ title: APP, body: `${name} دوستیتو قبول کرد`, route: { kind: "chat", username } }),
  turn: (opponent: string, gameId: string, gameKind: string): PushNotice => ({ title: "نوبت توئه", body: `${GAME_NAMES[gameKind] ?? "بازی"} با ${opponent}`, route: { kind: "game", gameId, gameKind } }),
  /** `username` is the inviter's: the game is not mine until I join, so the phone opens their chat, where the card has «بزن بریم». */
  invite: (name: string, username: string, gameId: string, gameKind: string): PushNotice => ({ title: APP, body: `${name} دعوتت کرد به ${GAME_NAMES[gameKind] ?? "بازی"}`, route: { kind: "game", gameId, gameKind, username } }),
};

/** The JSON body for APNs: the alert, the badge and the small `yb` object the phone routes by. */
export function payloadOf(notice: PushNotice, badge: number): string {
  return JSON.stringify({ aps: { alert: { title: notice.title, body: notice.body }, badge, sound: "default" }, yb: notice.route });
}

/** The name people are shown for a user: the display name, else the username. */
export async function nameOf(deps: Pick<Deps, "db">, userId: string): Promise<{ name: string; username: string } | undefined> {
  const [row] = await deps.db.select({ name: users.displayName, username: users.username }).from(users).where(eq(users.id, userId));
  return row?.username ? { name: row.name?.trim() || row.username, username: row.username } : undefined;
}

/**
 * Pushes to phones through APNs. Everything here is fire and forget: a failure is logged as a line and never reaches the request.
 * Without the APNS_* variables nothing is sent. A token Apple calls dead (410, BadDeviceToken, Unregistered) is deleted.
 */
export function createPush(deps: Deps, transport: ApnsTransport = createHttp2Transport()) {
  const { apns } = deps.config;
  const jwt = apns ? createJwtSource(apns, deps.now) : undefined;
  const pending = new Set<Promise<void>>();

  async function deliver(userId: string, notice: PushNotice) {
    const tokens = await deps.db.select().from(deviceTokens).where(eq(deviceTokens.userId, userId));
    if (tokens.length === 0) return;
    const totals = await unreadTotals(deps.db, userId);
    const body = payloadOf(notice, totals.total + totals.friendRequests);
    const dead: string[] = [];
    await Promise.all(
      tokens.map(async ({ token, environment }) => {
        try {
          const { status, reason } = await transport({ token, environment, topic: APNS_TOPIC, jwt: jwt!(), body });
          if (status === 410 || (status === 400 && (reason === "BadDeviceToken" || reason === "Unregistered"))) dead.push(token);
          else if (status !== 200) deps.log(`push refused ${status} ${reason ?? ""}`.trim());
        } catch {
          deps.log("push failed");
        }
      }),
    );
    if (dead.length) await deps.db.delete(deviceTokens).where(inArray(deviceTokens.token, dead));
  }

  const track = (run: Promise<void>) => {
    const safe = run.catch(() => deps.log("push failed"));
    pending.add(safe);
    void safe.finally(() => pending.delete(safe));
  };
  const quiet = (userId: string, chat?: string) => !apns || (chat !== undefined && deps.hub.hasChatOpen(userId, chat));

  return {
    /**
     * Tells `toId` about something `fromId` did: `make` gets the sender's name and username. `chat` is the conversation it is about;
     * when the person has it open nothing is sent.
     */
    from(fromId: string, toId: string, make: (who: { name: string; username: string }) => PushNotice, chat?: string): void {
      if (quiet(toId, chat)) return;
      track(
        nameOf(deps, fromId).then((who) => {
          if (who) return deliver(toId, make(who));
        }),
      );
    },
    /** Sends a finished notice to every phone of the user. */
    notify(userId: string, notice: PushNotice, chat?: string): void {
      if (!quiet(userId, chat)) track(deliver(userId, notice));
    },
    /** Resolves when the pushes started so far are done (for tests and a clean stop). */
    settled: async () => void (await Promise.all(pending)),
  };
}

export type Push = ReturnType<typeof createPush>;
