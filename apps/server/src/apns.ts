import { createPrivateKey, createSign } from "node:crypto";
import http2 from "node:http2";
import type { Config } from "./config.js";

export const APNS_TOPIC = "com.yebeyt.app";
export type ApnsEnvironment = "sandbox" | "production";

/** What APNs answered: the status and, for a refusal, its `reason`. A failure to reach it is thrown. */
export type ApnsResult = { status: number; reason?: string };
/** Sends one notification to one phone. Production uses HTTP/2 to Apple; tests give a fake one. */
export type ApnsTransport = (message: { token: string; environment: ApnsEnvironment; topic: string; jwt: string; body: string }) => Promise<ApnsResult>;

const HOSTS: Record<ApnsEnvironment, string> = { production: "https://api.push.apple.com", sandbox: "https://api.sandbox.push.apple.com" };
const JWT_MAX_AGE_MS = 50 * 60 * 1000; // Apple wants a new token at least hourly, and refuses one that is made for every call
const REQUEST_TIMEOUT_MS = 10_000;
const IDLE_TIMEOUT_MS = 60_000;

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

/** The provider token APNs wants: ES256, `kid` the key id, `iss` the team. Cached for 50 minutes. */
export function createJwtSource(apns: NonNullable<Config["apns"]>, now: () => Date) {
  let cached: { jwt: string; at: number } | undefined;
  const source = (): string => {
    const t = now().getTime();
    if (cached && t - cached.at < JWT_MAX_AGE_MS) return cached.jwt;
    const input = `${b64url(JSON.stringify({ alg: "ES256", kid: apns.keyId }))}.${b64url(JSON.stringify({ iss: apns.teamId, iat: Math.floor(t / 1000) }))}`;
    const signature = createSign("SHA256").update(input).sign({ key: createPrivateKey(apns.key), dsaEncoding: "ieee-p1363" });
    cached = { jwt: `${input}.${b64url(signature)}`, at: t };
    return cached.jwt;
  };
  return Object.assign(source, { reset: () => void (cached = undefined) });
}

/** The provider token source of `createJwtSource`, with a way to forget the cached token (APNs said `ExpiredProviderToken`). */
export type JwtSource = ReturnType<typeof createJwtSource>;

/** The real transport: one HTTP/2 connection per APNs host, kept while it works. */
export function createHttp2Transport(options: { hosts?: Record<ApnsEnvironment, string>; timeoutMs?: number } = {}): ApnsTransport {
  const { hosts = HOSTS, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const sessions = new Map<string, http2.ClientHttp2Session>();
  const sessionFor = (origin: string) => {
    let session = sessions.get(origin);
    if (!session || session.closed || session.destroyed) {
      const mine = http2.connect(origin);
      const forget = () => {
        if (sessions.get(origin) === mine) sessions.delete(origin);
      };
      mine.on("error", forget);
      mine.on("close", forget);
      mine.setTimeout(IDLE_TIMEOUT_MS, () => mine.close()); // a connection nobody used (or that died quietly) is let go
      mine.unref();
      sessions.set(origin, (session = mine));
    }
    return session;
  };
  /** A connection that failed or timed out is not trusted again: it is destroyed and the next call makes a new one. */
  const discard = (origin: string, session: http2.ClientHttp2Session) => {
    if (sessions.get(origin) === session) sessions.delete(origin); // a newer connection may be there already
    session.destroy();
  };
  return ({ token, environment, topic, jwt, body }) =>
    new Promise<ApnsResult>((resolve, reject) => {
      const origin = hosts[environment];
      const session = sessionFor(origin);
      const req = session.request({
        ":method": "POST",
        ":path": `/3/device/${token}`,
        authorization: `bearer ${jwt}`,
        "apns-topic": topic,
        "apns-push-type": "alert",
        "apns-priority": "10",
        "content-type": "application/json",
      });
      req.setTimeout(timeoutMs, () => {
        discard(origin, session);
        reject(new Error("apns: timeout"));
      });
      let status = 0;
      let text = "";
      req.setEncoding("utf8");
      req.on("response", (headers) => (status = Number(headers[":status"])));
      req.on("data", (chunk: string) => (text += chunk));
      req.on("error", (e) => {
        discard(origin, session);
        reject(e);
      });
      req.on("close", () => {
        if (!status) {
          discard(origin, session);
          return reject(new Error("apns: no answer"));
        }
        let reason: string | undefined;
        try {
          reason = (JSON.parse(text) as { reason?: string }).reason;
        } catch {
          // an empty body is a success
        }
        resolve({ status, reason });
      });
      req.end(body);
    });
}
