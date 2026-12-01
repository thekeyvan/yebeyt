import { identitiesHeader, linkConflictHeader } from "../account/debug";
import { problem } from "../account/usernameRules";
import type { Call } from "./bff";
import { friendsAnswer, World, type Me } from "./stubFriends";
import { falOpenedHeader, playStubHeader } from "../play/debug";
import { messagesAnswer, MessagesWorld } from "./stubMessages";
import { playAnswer, PlayWorld } from "./stubPlay";

// A server that answers for the debug sign-in (the phone's `-beytSignedIn 1`, which is answered on the phone): only in a dev build or one built with
// NEXT_PUBLIC_DEV_PAGES=1 (`lib/dev.ts`; the switch is baked in at build time, so a variable set on a running server cannot turn it on), a session whose
// tokens begin with «debug-» is answered here, in memory, and never reaches the real server. Any other build never asks it.

type Spec = { id: string; username: string | null; displayName: string | null; provider: "apple" | "google"; syncFails: boolean; email: string | null; visibility?: Visibility };
type Visibility = "public" | "private";

type Account = {
  spec: Spec;
  user: Record<string, unknown>;
  divan: Map<string, { key: string; keptAt?: string; removedAt?: string }>;
  reactions: Map<string, string>;
  rounds: Set<string>;
  points: number;
  progress: { points: number; streakDays: number; streakLastDate: string | null; bestByGame: Record<string, number> };
  privacy: Record<string, unknown>;
  world: World;
  messages: MessagesWorld;
  play: PlayWorld;
  /** The linked sign-in methods, oldest first; made on the first call that asks (`identitiesOf`). */
  identities?: Identity[];
};

type Identity = { provider: "apple" | "google"; email: string | null; relay: boolean; createdAt: string };

// On `globalThis`, so that the routes of the app, which may be built apart, share one set of accounts.
const accounts: Map<string, Account> = ((globalThis as { __beytStub?: Map<string, Account> }).__beytStub ??= new Map());
/** The accounts that were deleted: the real server knows no session of them any more. */
const deleted: Set<string> = ((globalThis as { __beytStubDeleted?: Set<string> }).__beytStubDeleted ??= new Set());

/** The server's defaults for the privacy settings (`PRIVACY_DEFAULTS` in apps/server/src/routes/privacy.ts): everything shows to friends. */
const privacyDefaults: Record<string, unknown> = { keptAudience: "friends", dailyAudience: "friends", reactionsAudience: "friends", findableByEmail: true, showOnline: true, inGlobalLeaderboard: false, messagesFrom: "friends", gameInvitesFrom: "all", allowReposts: true };

/** The fields a privacy update may carry (it is strict): the new ones, and the two-valued ones of older apps, which the new ones win over. */
const privacyFields = [...Object.keys(privacyDefaults), "keptVisibility", "dailyVisibility"];

/** The settings as the server answers them: the older two-valued fields are there too (`everyone` reads as `friends`). */
const privacyAnswer = (settings: Record<string, unknown>) => ({ ...settings, keptVisibility: settings.keptAudience === "me" ? "me" : "friends", dailyVisibility: settings.dailyAudience === "me" ? "me" : "friends" });

/** A slug of a poet or a mood in `PUT /v1/me/taste`. */
const slugs = (value: unknown): boolean => Array.isArray(value) && value.length <= 30 && value.every((one) => typeof one === "string" && /^[a-z0-9_-]{1,40}$/.test(one));

/** Names the debug server says are taken. */
export const takenUsernames = ["sara", "sara.ghazal", "aryan", "hafez", "niloofar"];

const encode = (spec: Spec): string => Buffer.from(JSON.stringify(spec)).toString("base64url");

/** The access token of a debug session: like the server's JWT it carries an expiry (`exp`, in 15 minutes) and has three parts, so the door treats it as one (`POST /auth/live` hands it out until a minute is left). */
const accessToken = (spec: Spec): string => `debug-access.${encode({ ...spec, exp: Math.floor(Date.now() / 1000) + 900 } as Spec)}.signature`;

const isDebugToken = (token: unknown): token is string => typeof token === "string" && token.startsWith("debug-");

/** The session of a debug sign-in; the access token carries who it is, so the server needs no table of sessions. */
function debugSession(given: Partial<Spec>): Response {
  return Response.json(sessionOf(given));
}

function sessionOf(given: Partial<Spec>) {
  const spec: Spec = { id: crypto.randomUUID(), username: null, displayName: null, provider: "apple", syncFails: false, email: "niloofar@example.com", ...given };
  deleted.delete(spec.id); // signing in again after a deletion makes a new account
  return { accessToken: accessToken(spec), refreshToken: `debug-refresh.${encode(spec)}`, user: accountOf(spec).user };
}

function accountOf(spec: Spec): Account {
  let account = accounts.get(spec.id);
  if (!account) {
    // A new account is private until it chooses (the column's default); one that has a username is public unless it is asked to be private (the phone's `-beytVisibility`).
    const visibility = spec.visibility ?? (spec.username === null ? "private" : "public");
    const user = { id: spec.id, username: spec.username, displayName: spec.displayName, avatar: null, usernameChangedAt: null, createdAt: "2026-11-20T08:00:00.000Z", providers: [spec.provider], email: spec.email ?? null, visibility, newsOptIn: false };
    account = { spec, user, divan: new Map(), reactions: new Map(), rounds: new Set(), points: 0, progress: { points: 0, streakDays: 0, streakLastDate: null, bestByGame: {} }, privacy: { ...privacyDefaults }, world: new World(), messages: new MessagesWorld(), play: new PlayWorld() };
    accounts.set(spec.id, account);
  }
  return account;
}

/** An identity as the debug server shows it: Apple's is a relay address, Google's a gmail one, unless the account signed in with Google (then its own email). */
function identityOf(provider: "apple" | "google", spec: Spec): Identity {
  const own = provider === "google" && spec.provider === "google" ? spec.email : null;
  const email = own ?? (provider === "apple" ? "niloofar.x7@privaterelay.appleid.com" : "niloofar@gmail.com");
  return { provider, email, relay: email.endsWith("@privaterelay.appleid.com"), createdAt: "2026-11-20T08:00:00.000Z" };
}

/** The identities of the account; the first time they are asked, `beytIdentities` (`apple|google|both`) may say which there are, else only the one it signed in with. */
function identitiesOf(account: Account, headers?: Record<string, string>): Identity[] {
  if (!account.identities) {
    const wanted = headers?.[identitiesHeader];
    const providers = wanted === "both" ? ["apple", "google"] : wanted === "apple" || wanted === "google" ? [wanted] : [account.spec.provider];
    account.identities = providers.map((provider) => identityOf(provider as "apple" | "google", account.spec));
  }
  return account.identities;
}

const later = (a?: string, b?: string): string | undefined => (a === undefined ? b : b === undefined ? a : a > b ? a : b);
const error = (status: number, code: string) => Response.json({ error: code }, { status });
const specOf = (token: string): Spec => JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()) as Spec;

/** The refusals of the real server's rules for a username, in the codes it answers with. */
const usernameCodes = { too_short: "username_too_short", too_long: "username_too_long", bad_chars: "username_bad_chars", reserved: "username_reserved" } as const;

/**
 * The debug sign-in (the phone's `-beytSignedIn 1`): a sign-in with a fake provider token `debug-<base64url of {id, username, displayName, provider, syncFails, email}>`
 * (`visibility` is the page: public for an account that has a username, private for a new one, unless given (the phone's `-beytVisibility`); `id` makes it the same account on a later sign-in, `username` null: a new account that still has to choose one; `syncFails`: the divan is refused, for the sign-out warning; `email` is niloofar@example.com unless given, null for an account with none) starts a session, and a call
 * with the tokens of one is answered here. Undefined for everything else, which goes to the real server.
 */
export function debugAnswer(call: Call): Response | undefined {
  const given = call.body ? (JSON.parse(call.body) as Record<string, unknown>) : {};
  const token = call.path === "/v1/auth/google" ? given.idToken : call.path === "/v1/auth/apple" ? given.identityToken : undefined;
  if (isDebugToken(token)) return debugSession(JSON.parse(Buffer.from(token.slice("debug-".length), "base64url").toString()));
  return isDebugToken(call.credential) ? stubAnswer(call) : undefined;
}

/** What a visitor with no session that asks for the stub (`x-beyt-play-stub`, from `sessionStorage.beytPlayStub = "1"`: the phone's `-beytPlayStub 1`) is answered for games and challenges. */
const guestPlay: PlayWorld = ((globalThis as { __beytGuestPlay?: PlayWorld }).__beytGuestPlay ??= new PlayWorld());

export function playStubAnswer({ method, path, credential, body, headers }: Call): Response | undefined {
  if (headers?.[playStubHeader] !== "1" || isDebugToken(credential)) return undefined;
  const url = new URL(path, "http://stub");
  return playAnswer({ method, pathname: url.pathname, given: body ? (JSON.parse(body) as Record<string, any>) : {}, hasToken: credential !== undefined, world: guestPlay });
}

/** Answers `call` as the server would, for an account that signed in with the debug sign-in. */
function stubAnswer({ method, path, credential, body, headers }: Call): Response {
  const url = new URL(path, "http://stub");
  const given = body ? (JSON.parse(body) as Record<string, any>) : {};
  const account = accountOf(specOf(credential ?? ""));
  const route = `${method} ${url.pathname}`;
  const { searchParams } = url;
  if (deleted.has(account.spec.id)) return error(401, "unauthorized");
  // The page's fake socket opened a فال دونفره: the game has its ghazal and the chat has the message, as the server writes them.
  const [openedGame, openedWith, openedPath] = headers?.[falOpenedHeader]?.split("|") ?? [];
  if (openedGame && openedWith && openedPath) {
    account.play.opened.set(openedGame, openedPath);
    account.messages.addFalResult(openedGame, openedWith, openedPath);
  }
  if (account.spec.syncFails && url.pathname === "/v1/me/divan") return error(503, "unavailable");

  switch (route) {
    case "POST /v1/auth/refresh":
      return Response.json({ accessToken: accessToken(account.spec), refreshToken: `debug-refresh.${encode(account.spec)}`, user: account.user });
    case "POST /v1/auth/logout":
      return new Response(null, { status: 204 });
    case "GET /v1/me":
      return Response.json(account.user);
    case "DELETE /v1/me":
      accounts.delete(account.spec.id);
      deleted.add(account.spec.id);
      return new Response(null, { status: 204 });
    case "PUT /v1/me/avatar":
      account.user = { ...account.user, avatar: given };
      return Response.json(account.user);
    case "PUT /v1/me/news":
      if (typeof given.optIn !== "boolean") return error(400, "invalid_request");
      account.user = { ...account.user, newsOptIn: given.optIn };
      return Response.json(account.user);
    case "GET /v1/me/privacy":
      return Response.json(privacyAnswer(account.privacy));
    case "PUT /v1/me/privacy":
      if (!Object.keys(given).every((field) => privacyFields.includes(field))) return error(400, "invalid_request");
      // The older fields only carry the divan's and the likes' setting when the new ones are not sent.
      account.privacy = {
        ...account.privacy,
        ...(given.keptVisibility === undefined ? {} : { keptAudience: given.keptVisibility, reactionsAudience: given.keptVisibility }),
        ...(given.dailyVisibility === undefined ? {} : { dailyAudience: given.dailyVisibility }),
        ...Object.fromEntries(Object.entries(given).filter(([field]) => field in privacyDefaults)),
      };
      return Response.json(privacyAnswer(account.privacy));
    case "PUT /v1/me/visibility":
      if (given.visibility !== "public" && given.visibility !== "private") return error(400, "invalid_request");
      account.user = { ...account.user, visibility: given.visibility };
      return Response.json(account.user);
    case "PUT /v1/me/taste":
      if (!slugs(given.poets) || !slugs(given.moods)) return error(400, "invalid_request");
      return new Response(null, { status: 204 });
    case "PUT /v1/me/profile":
      account.user = { ...account.user, displayName: String(given.displayName ?? "").trim() };
      return Response.json(account.user);
    case "GET /v1/usernames/check": {
      const name = searchParams.get("u") ?? "";
      const reason = problem(name) ?? (takenUsernames.includes(name) ? "taken" : undefined);
      return Response.json(reason ? { available: false, reason } : { available: true });
    }
    case "GET /v1/usernames/suggestions": {
      const base = searchParams.get("base") ?? "beyt";
      return Response.json({ suggestions: [`${base}_`, `${base}.beyt`, `${base}42`].filter((name) => !takenUsernames.includes(name)) });
    }
    case "PUT /v1/me/username": {
      const name = String(given.username ?? "");
      const refused = problem(name);
      if (refused) return error(400, usernameCodes[refused]);
      if (takenUsernames.includes(name)) return error(409, "username_taken");
      account.user = { ...account.user, username: name, usernameChangedAt: new Date().toISOString(), ...(given.visibility === "public" || given.visibility === "private" ? { visibility: given.visibility } : {}) };
      return Response.json(account.user);
    }
    case "GET /v1/me/divan":
      return Response.json({ items: [...account.divan.values()] });
    case "PUT /v1/me/divan":
      for (const item of given.items as { key: string; keptAt?: string; removedAt?: string }[]) {
        const known = account.divan.get(item.key);
        const keptAt = later(known?.keptAt, item.keptAt);
        const removedAt = later(known?.removedAt, item.removedAt);
        account.divan.set(item.key, { key: item.key, ...(keptAt && { keptAt }), ...(removedAt && { removedAt }) });
      }
      return Response.json({ items: [...account.divan.values()] });
    case "PUT /v1/reactions/like":
    case "PUT /v1/reactions/repost":
    case "DELETE /v1/reactions/like":
    case "DELETE /v1/reactions/repost": {
      const id = `${url.pathname.split("/")[3]}|${searchParams.get("key")}`;
      if (method === "PUT") account.reactions.set(id, new Date().toISOString());
      else account.reactions.delete(id);
      return Response.json({ likes: 0, reposts: 0, likedByMe: false, repostedByMe: false });
    }
    case "GET /v1/me/reactions":
      return Response.json({ items: [...account.reactions].map(([id, at]) => ({ key: id.slice(id.indexOf("|") + 1), kind: id.slice(0, id.indexOf("|")), at })), nextCursor: null });
    case "POST /v1/scores":
      if (account.rounds.has(given.roundId)) return error(409, "conflict");
      account.rounds.add(given.roundId);
      account.points += Number(given.points) || 0;
      return Response.json({ week: "2026-W48", weekPoints: account.points });
    case "POST /v1/daily":
      return Response.json({ date: given.date, solved: given.solved, tries: given.tries });
    case "PUT /v1/me/progress": {
      const before = account.progress;
      account.progress = {
        points: Math.max(before.points, given.points),
        streakDays: Math.max(before.streakDays, given.streakDays),
        streakLastDate: [before.streakLastDate, given.streakLastDate].filter((day): day is string => day !== null).sort().at(-1) ?? null,
        bestByGame: Object.fromEntries([...new Set([...Object.keys(before.bestByGame), ...Object.keys(given.bestByGame)])].map((game) => [game, Math.max(before.bestByGame[game] ?? 0, given.bestByGame[game] ?? 0)])),
      };
      return Response.json(account.progress);
    }
    case "GET /v1/me/identities":
      return Response.json({ items: identitiesOf(account, headers) });
    case "POST /v1/me/identities": {
      const identities = identitiesOf(account, headers);
      const token = given.provider === "google" ? given.idToken : given.identityToken;
      if ((given.provider !== "apple" && given.provider !== "google") || !isDebugToken(token)) return error(400, "invalid_request");
      const theirs = JSON.parse(Buffer.from(token.slice("debug-".length), "base64url").toString()) as Partial<Spec>;
      if (headers?.[linkConflictHeader] === "1") return Response.json({ error: "identity_in_use", username: "sara.ghazal" }, { status: 409 });
      if (identities.some((one) => one.provider === given.provider)) return Response.json({ linked: true, switched: false, user: account.user });
      if (theirs.username) {
        if (account.user.username) return Response.json({ error: "identity_in_use", username: theirs.username }, { status: 409 });
        // My account is empty: it moves into theirs, and the session is theirs.
        return Response.json({ linked: true, switched: true, ...sessionOf({ provider: given.provider, ...theirs }) });
      }
      identities.push(identityOf(given.provider, { ...account.spec, provider: given.provider, email: theirs.email ?? null }));
      account.user = { ...account.user, providers: identities.map((one) => one.provider) };
      return Response.json({ linked: true, switched: false, user: account.user });
    }
    case "DELETE /v1/me/identities/apple":
    case "DELETE /v1/me/identities/google": {
      const identities = identitiesOf(account, headers);
      const provider = url.pathname.split("/")[4];
      if (!identities.some((one) => one.provider === provider)) return error(404, "not_found");
      if (identities.length === 1) return error(409, "last_identity");
      account.identities = identities.filter((one) => one.provider !== provider);
      account.user = { ...account.user, providers: account.identities.map((one) => one.provider) };
      return new Response(null, { status: 204 });
    }
    case "GET /v1/me/stats":
      return Response.json({ totalPoints: account.points, weekPoints: account.points, streakDays: account.progress.streakDays, league: { tier: 1 } });
    default:
      return (
        playAnswer({ method, pathname: url.pathname, given, hasToken: true, world: account.play, messages: account.messages }) ??
        messagesAnswer({ method, pathname: url.pathname, search: searchParams, given, world: account.messages, friends: account.world }) ??
        friendsAnswer({ method, pathname: url.pathname, search: searchParams, given, world: account.world, me: account.user as Me, mine: new Set(account.reactions.keys()) }) ??
        error(404, "not_found")
      );
  }
}
