# apps/web: yebeyt.com

The public website (Next.js, App Router). The plan is in `docs/build-list-website-2026-11-30.md`; the repo map is in `AGENTS.md`.

## Run

From the repo root: `pnpm install`, then

```bash
pnpm --filter @yebeyt/web dev          # :3000
pnpm --filter @yebeyt/web build && pnpm --filter @yebeyt/web start
pnpm --filter @yebeyt/web typecheck
pnpm --filter @yebeyt/web test         # Vitest
pnpm --filter @yebeyt/web e2e          # Playwright against a production build (E2E_PORT picks the port)
pnpm --filter @yebeyt/web e2e:stats    # the visit counter's tests: their own build, with a website id and a fake Umami (never at the same time as `e2e`)
```

## Variables

| Name | When | What |
|---|---|---|
| `API_URL` | run time | The server's address; default the Railway URL. The link pages read it. |
| `GANJOOR_DATA_URL` | run time | Replaces the address of ganjoor-data (the e2e tests serve a fixture). |
| `UMAMI_URL` | run time, server only | Where our Umami listens, on Railway's private network: `http://umami.railway.internal:8080`. The stats routes (`/api/stats/*`) answer 404 without it. |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | **build time** | The site's id in Umami. Without it the page has no counting tag and nothing is counted. The Dockerfile passes it on; changing it in Railway rebuilds the site. |

## Visit counting

Visits are counted by our own Umami (service `umami` on Railway, with its own Postgres and Valkey). The browser never talks to it: the tag loads `/api/stats/script.js` and posts to `/api/stats/api/send`, which this server passes on without the visitor's address, cookies or referrer, so Umami stores no IP (the price: no country). No cookies, no storage, Do Not Track is respected, and the page's title is never sent. The hook that trims what is sent is `lib/stats/beforeSend.ts`; the events (`store`, `web-play`, `fal-share`, `fal-done`) carry a name only.

### Owner: switching it on

1. Open the Umami dashboard (`https://umami-production-0907edcd.up.railway.app`) and log in with the default account.
2. Change the default password at once (Settings, Profile).
3. Settings, Websites, Add website: name `yebeyt.com`, domain `yebeyt.com`. Copy the website's id.
4. In Railway, service `web`, Variables: set `NEXT_PUBLIC_UMAMI_WEBSITE_ID` to that id. Railway rebuilds the site; once it is up, visits are counted.
