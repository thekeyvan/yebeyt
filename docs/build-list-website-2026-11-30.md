# Build list: the public website, yebeyt.com (30 Nov)

The owner asked for a public site that search engines can find, following every SEO rule. From any page of it, people can either install the app or play on the web. Until now yebeyt.com had only one line and an App Store button.

The design is row ۱۴ of the canvas (https://claude.ai/artifact/JiaDy1vekUMDw6QxCTJNoH). The boards are in `design/canvas/project/` and are written by `design/canvas/gen_site.py`. Render them with:

```bash
python3 -I design/canvas/shoot.py design <out> SiteHome.dc.html
```

The big boards take about a minute each.

| Board | Page | Path |
|---|---|---|
| `SiteHome` / `SiteHomeM` | Home, on desktop and on a phone | `/` |
| `SitePoet` | A poet (Hafez: one book, its sections, his most-read ghazals, a game, other poets) | `/hafez` |
| `SitePoem` / `SitePoemM` | A poem: the text, a meaning for each couplet, the recitation, «بازی با این غزل», the fal, the poet's other ghazals | `/hafez/ghazal/sh3` |
| `SiteFal` / `SiteFalM` | The fal, played on the page itself (`SiteFalM` is the result) | `/fal` |
| `SiteGames` | The games: today's puzzle, all nine, مشاعره | `/games` |
| `SiteSEO` | The rules. Read it before planning | |

The phone screens drawn inside these boards are the app's own boards. On the site they become **images** (WebP screenshots made with `shoot.py`), not HTML.

## Decisions (lead, 30 Nov; check with the owner where marked)

- **Where things live.**
  - `yebeyt.com` (`apps/web`) is the public site that search engines index. Pages are rendered on the server, and the whole poem is in the HTML.
  - `app.yebeyt.com` (`apps/webapp`) is the app running on the web. Its reader and library pages point their `canonical` at the twin page on yebeyt.com. Its personal pages (من, پیام‌ها, games with friends) carry `noindex`.
- **Addresses** copy Ganjoor's paths: `/hafez`, `/hafez/ghazal`, `/hafez/ghazal/sh3`. They are short, Latin and never change. Persian goes in titles and text, never in the address.
- **Reserved first segments.** `fal`, `games`, `poets`, `c`, `i`, `g`, `en`, `privacy`, `terms`, `support` and `.well-known` can never be a poet's slug. A test checks this against `poets.json`.
- **The fal on the web.**
  - It is played on `/fal` itself: hold the ring for 2 seconds and the result appears on the same page. The ghazal is picked at random from Hafez's 495.
  - The result has the first couplet, «حافظ چی می‌گه؟», «کل غزل و خوانش» (which opens the poem page), «کارتش رو بفرست» and «یه نیت دیگه».
  - Nothing is kept. The wish is never typed, never sent and never stored. The list of past fals and the fal with a friend stay in the app.
- **Install buttons.**
  - The App Store button appears only when `APP_STORE_ID` is set, which is when version 2 is live on the store (`apps/web/lib/config.ts`). Until then «روی وب بازی کن» is the only main button.
  - Android shows «به‌زودی», with the web offered instead.
  - On desktop, a QR code points to the download.
  - The Smart App Banner (`apple-itunes-app` with `app-argument` set to the same path) is added once the id exists.
- **Content we add over Ganjoor.** This is what keeps the pages from being plain copies of Ganjoor:
  - our own short introduction for each poet;
  - «حافظ چی می‌گه؟»;
  - the game for the same poem;
  - related poems.

  Every poem page says «متن و خوانش از گنجور» with a link to Ganjoor. Meanings and summaries that Ganjoor marks as written by AI (`summaryAi`, and the AI-written meanings) carry the same label on our pages.
- **Today's couplet on the home page.** It is chosen by Tehran day from the game deck (`games.json`), so it is the same for everyone that day. The page is rebuilt every day (ISR).

## Slices

Build them in order. Each slice gets its own branch and follows the loop in `AGENTS.md`. Every page is in Persian, right to left, and works at 375, 390 and 1280 px.

### S1 `feat/site-shell`: the frame and the home page

- `apps/web/components/site/`: the header (logo, links, search box, «روی وب باز کن»), the footer, `StoreButton`, `WebButton`, the Android «به‌زودی» line, the FAQ, the QR, and `PhoneShot` (an image with a fixed size).
- `/` follows `SiteHome` and `SiteHomeM`:
  - the hero;
  - today's couplet;
  - the four cards (بخون, بازی کن, فال بگیر, با دوستات);
  - the poets;
  - the fal band;
  - the most-read ghazals;
  - the games;
  - download;
  - the FAQ.
- On a phone, a bar at the bottom holds the install and web buttons.
- JSON-LD on every page: `WebSite` with `SearchAction`, and `Organization`. The home also gets `MobileApplication` and `FAQPage`.
- The phone pictures are exported from the canvas into `apps/web/public/shots/*.webp`. Write a small script for this next to `shoot.py`, so they can be made again later.
- `/en` keeps its English page and gets the same frame in English.
- **Done when:**
  - Lighthouse on a phone scores performance ≥ 90, SEO 100 and accessibility ≥ 95;
  - LCP is under 2.5 s and CLS under 0.1;
  - the page reads correctly with JavaScript turned off (a Playwright test);
  - the title and description match the `SiteSEO` table.

### S2 `feat/site-poems`: poets, sections and poems

- `/poets` lists all the poets. `/[poet]` follows `SitePoet`. `/[poet]/[...path]` shows a section list, or a poem as in `SitePoem` and `SitePoemM`.
- **Data:**
  - The bundled books (`apps/ios/Yebeyt/Resources/Data`, copied at build as the webapp does) are read on the server.
  - Other poems come from the pinned ganjoor-data commit, fetched by the server and cached forever, because the commit never changes.
  - The most-read poems (from the `index-*.json` popularity) are built ahead with `generateStaticParams`. The rest are rendered on their first visit.
- **Poem page:**
  - one H1, «غزل ۳ حافظ» with the first hemistich;
  - chips for the number of couplets, the metre and whether there is a recitation;
  - the recitation player, which loads its audio from api.ganjoor.net only after the first press;
  - couplets side by side on desktop and stacked on a phone, each with a «معنی» toggle (the first one or two open; the text is in the HTML even when closed);
  - «درباره‌ی این غزل»;
  - links to the previous and next poem;
  - the side cards: install, «روی وب بخون» (`app.yebeyt.com/poem/<path>`), «بازی با این غزل» (`app.yebeyt.com/games/jigsaw?poem=<path>`) and the fal.
- **JSON-LD:**
  - poet pages get `Person` and `BreadcrumbList`;
  - poems get `CreativeWork` (`genre`, `author`, `isPartOf`, `inLanguage: fa`), `BreadcrumbList`, and `AudioObject` when there is a recitation.
- **Sitemaps:** `app/sitemap.ts` with `generateSitemaps`: one file for the poets and sections, and the poems split into files of at most 50,000 addresses.
- **In the webapp:** add `alternates.canonical` to the reader and library pages, and `robots: { index: false }` to the personal pages.
- A poem that doesn't exist answers with a real 404, the Persian «پیدا نشد» page.
- **Done when:**
  - Google's Rich Results Test passes for one poem and one poet;
  - every page has a unique title and description (a test over a sample of 200 poems);
  - the sitemap is valid;
  - nothing is fetched from Ganjoor until the recitation is played;
  - the reserved-slug test passes.

### S3 `feat/site-fal`: the fal on the site

- `/fal` follows `SiteFal`:
  - the night hero, the book and the شاخ نبات;
  - the wish text (the same words as the app, `WISH` in `gen_fal.py`);
  - the hold ring, 2 seconds, which also works with the keyboard: hold Space or Enter;
  - how it works, the fal with a friend in the app, famous ghazals, and the FAQ (`FAQPage`).
- **Result** (`SiteFalM`):
  - it comes from a small route, `GET /api/fal/<n>`, that returns the first couplet, the reading and the path;
  - the client picks `n`;
  - the result never gets an address of its own, so it is never indexed.
- **Share card:**
  - a 1200×630 OG image, and a 1080×1920 story image, of the result card;
  - first try `next/og` with Persian text. It may not join the letters correctly. If it doesn't, draw the image with `@napi-rs/canvas`, or make the cards ahead of time for all 495 ghazals with the canvas tooling;
  - start with a short spike and report back.
- **Done when:** the result appears without a page load, nothing is stored, the hold works with a mouse, a finger and the keyboard, and the share card shows the couplet with its letters correctly joined.

### S4 `feat/site-games`: the games page

- `/games` follows `SiteGames`:
  - today's puzzle card, whose «همین‌جا حلش کن» opens `app.yebeyt.com/games/daily`;
  - all nine games, each opening its page in the web app (the friends games say «روی وب، با حساب»);
  - the مشاعره band;
  - the FAQ.
- **Done when:** every card opens the right web-app route, and the page passes the same Lighthouse limits as S1.

### S5 `feat/site-share`: sharing and search consoles

- OG images for the home, every poet and every poem (a card with the couplet in the style of the fal card), using what the S3 spike chose.
- The Smart App Banner and universal links for the poem addresses (`/.well-known/apple-app-site-association` exists and claims only `/c/*`, `/g/*` and `/i/*`; add the poem paths when the app can open them, app slice 9).
- `robots.ts`: point to the sitemap index.

## For the owner

- Verify yebeyt.com in Google Search Console and Bing Webmaster Tools (a DNS TXT record), then submit the sitemap index `https://yebeyt.com/sitemap-index.xml` in both (it lists every sitemap file; `robots.txt` names it too).
- **Answered (1 Dec): measuring visits.** Yes, with our own Umami on Railway (service `umami` with its own Postgres, never the app's). The tracker and its calls go through yebeyt.com's own `/api/stats/*`, so Umami never sees an IP; no cookie, nothing kept in the browser, Do Not Track respected, the link pages counted as `/c/*`, `/i/*`, `/g/*`, no page titles. Events: `store`, `web-play`, `fal-share`, `fal-done`, with no data. The privacy page says so in both languages (branch `feat/site-analytics`). To switch it on: log in to Umami, change its default password, add the site `yebeyt.com`, and set its id as `NEXT_PUBLIC_UMAMI_WEBSITE_ID` on the `web` service (`apps/web/README.md`).
- **Answered (1 Dec): poet introductions.** The lead writes them and the owner reviews them: our own two paragraphs for each of the 246 poets, in `tools/ganjoor/intros.json` (branch `feat/poet-intros`); the poet page shows ours first and Ganjoor's bio only as a fallback, always with the link to Ganjoor. Review sheet: https://claude.ai/artifact/CbdFMn6xeLVipDp8detZZR.
- Set `APP_STORE_ID` when version 2 is live on the App Store.
