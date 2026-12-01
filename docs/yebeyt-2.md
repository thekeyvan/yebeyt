# yebeyt 2.0 · what we are building

Many look-alike Persian poetry apps launched in 2026. yebeyt 2.0 sets itself apart with a playful personality: games, a small circle of friends, and messages, around a calm reader. The design was settled screen by screen with the owner; this file is the decision record for building it. Anything not written here or on a board is still open: ask the user, don't invent.

It is a new app built from scratch, in a monorepo (layout in `AGENTS.md`). Nothing from the earlier 1.0 code or its server is reused and there is no earlier user data to migrate; 1.0 was never distributed. 2.0 ships as the same App Store app (`com.yebeyt.app`). iOS comes first; the web app, admin dashboard and Android come after the iOS slices and are not designed yet.

## Where the design lives

- Every screen is a board in `design/canvas/project/<Name>.dc.html` (390×844, one phone screen each). `design/canvas/project/canvas.json` holds each board's title and number.
- To look at boards, render them to PNG from the repo root: `mkdir -p /tmp/shots && python3 -I design/canvas/shoot.py design /tmp/shots Poem.dc.html Calm.dc.html` (needs Google Chrome on a Mac; it maps the canvas font URLs to the files in `design/canvas/fonts/` and `assets/fonts/`). Read the HTML for exact sizes, colours and copy.
- The live canvas (private, owner only) is https://claude.ai/artifact/JiaDy1vekUMDw6QxCTJNoH. The repo copy is the same content.
- Board numbers like «۴-۲» mean row 4, screen 2. The rows:

| Row | Flow | Boards (in order) |
|---|---|---|
| ۰ | Reference | `StickerSystem` design language · `Map` app map · `Poets` poet portraits · `GameIcons` · `GamesCatalog` · `EmptyRules` empty states |
| ۱ | شروع و حساب | `OnbWelcome` · `OnbTaste` · `OnbGame` · `OnbAccount` · `OnbUsername` · `OnbFriends` · `AccountGate` |
| ۲ | خونه، کاوش و کتابخونه | `Calm` · `Explore` · `Poet` · `PoetMany` · `Library` · `Book` · `BookSection` |
| ۳ | خوندن شعر | `Poem` · `PoemMeaning` · `PoemText` · `PoemScroll` · `PoemScrollHold` |
| ۴ | تب بازی و بازی‌های تکی | `GamesE` · `PlayDaily` · `JigsawE` · `JigsawResult` · `PlayPoet` · `PlayPoetAnswer` · `PlaySecond` · `PlayBook` · `PlayMatch` · `PlayListen` · `ChallengeSend` · `LeaderboardS` |
| ۵ | بازی با دوست | `GameLobby` · `ChallengeWeb` · `ChallengeAccept` · `PlayMosh` · `PlayDuel` |
| ۶ | پیام‌ها | `Inbox` · `Direct` · `SharedDivan` |
| ۷ | من | `Profile` · `Divan` · `Privacy` · `Avatar` · `InviteFriends` |
| ۸ | بازخورد | `FeedbackShake` · `FeedbackBug` · `FeedbackGame` |
| ۹ | حالت‌های خالی: خونه، کاوش و خوندن | `EmptyHomeFriends` · `EmptySearchStart` · `EmptySearchNone` · `EmptyLibraryNone` · `EmptySectionNone` · `EmptyNotFound` · `EmptyPoemOffline` · `EmptyReaderLoading` · `EmptyOffline` |
| ۱۰ | حالت‌های خالی: بازی | `EmptyDailyDone` · `EmptyDailyMissing` · `EmptyGameFailed` · `EmptyBoardNoPoints` · `EmptyBoardNoFriends` · `EmptyBoardNewWeek` · `EmptyBadges` · `EmptyLobbyNoFriends` · `EmptyGamesFriends` · `EmptyChallengeGone` |
| ۱۱ | حالت‌های خالی: دوستا، پیام‌ها و من | `EmptyPeopleNone` · `EmptyRequests` · `EmptyFriends` · `EmptyInbox` · `EmptyInboxGuest` · `EmptyChatNew` · `EmptySharedDivan` · `EmptyPickerSheet` · `EmptyDivan` · `EmptyDivanNone` · `EmptyDivanOffline` · `EmptyProfileGuest` · `EmptyInviteNoName` · `EmptyFalHistory` |
| ۱۲ | فال حافظ | `FalIntro` · `FalOpening` · `FalResult` · `FalGhazal` · `FalShare` · `FalFriend` · `FalPair` · `FalPairResult` · `FalHistory` |
| ۱۳ | صفحه‌ی عمومی و پیدا کردن دوست | `OnbVisibility` · `PersonPublic` · `PersonPrivate` · `PrivacyVisibility` · `PeopleStart` · `ContactsAsk` · `ContactsFound` · `ContactsNone` |
| ۱۴ | وبسایت yebeyt.com | `SiteHome` · `SiteHomeM` · `SitePoet` · `SitePoem` · `SitePoemM` · `SiteFal` · `SiteFalM` · `SiteGames` · `SiteSEO` |

Boards on the second canvas page (`Main`, `Games`, `GamesA`–`GamesD`, `Jigsaw`, `Leaderboard`, `Circle`, `Player`, `PoemFonts`) are old explorations. Don't build from them.

## Look: stickers

The full rules are on the `StickerSystem` board. In short:

- Colours: lapis `#2F35F5` (main), fire `#FF4D24` (streak, competition), amber `#FFB703` (points), green `#6CCB3A` (correct), magenta `#FF3D8B` (friends, poets), ink `#14112B` (text), paper `#F1EFEA` with dots `#D9D5CE` (background), white `#FFFFFF`.
- Stickers have a white border (3–5 pt) and a soft shadow (about `0 3 10` at 18% ink). No ink outlines.
- Cards, buttons, badges and text are always straight. Only decorative stickers tilt 5–12°, two or three per screen at most. One peeled corner per screen at most, on a big card. A sticker you are holding is bigger, tilted, with a longer shadow.
- Dotted paper background, like a sticker sheet, on every tab including home (the owner chose this over the plain home background on the `Calm` board).
- Fonts: titles **Lalezar**, interface **Vazirmatn**, poems **Parastoo Bold** (the default poem font). The text sheet also offers regular Parastoo. All four live in `assets/fonts/` with their OFL licences.
- App icon: for now the two-sticker mark from `StickerSystem` (drawn by `tools/make_icon.swift`).
- Tab bar: the `nav()` function in `design/canvas/gen_explore.py` is its exact spec (white card, raised round «بازی» in the middle, avatar on «من», unread badge on «پیام‌ها»). Until avatars exist (slice 5) «من» shows our own line icon in the same ring.
- Icons are our own (the app's line icons and the game icons in `design/canvas/gameicons.py`: round stickers, white border, one colour per game). No SF Symbols in the visible design.
- Tabs: خونه · کاوش · بازی · پیام‌ها · من.

**Motion.** The owner asked for livelier, Duolingo-like animation (24 Nov). One vocabulary in `apps/ios/Yebeyt/Design/Motion.swift` (numbers), `Burst.swift` (the pure piece generator) and `MotionEffects.swift` (the views), all under 0.5 s and never blocking a tap:
- `bouncy`: spring, response 0.35, damping 0.55 (visible overshoot). Toasts drop in with it (`Motion.toast`); the next deck card springs in with it.
- `pop`: scale 1 → 1.35 → 0.9 → 1.05 → 1 over 0.45 s; stickers also wiggle ±8°. Turning a mark off pops smaller (1.15, 0.3 s, no wiggle, no particles).
- `press`: every sticker button squishes to 0.92 while pressed and springs back (response 0.3, damping 0.5): `PressStyle` (`.buttonStyle(.press)`) and `pressSquish` inside the sticker button styles.
- `burst`: the pieces and the icon's own move belong to the action (the owner wanted pop-ups related to the icon, 24 Nov), in sticker colours, fading in 0.6 s. No crescents or stars. A **like** pops and 4–6 small hearts (fire, pink) float up with a sideways drift; a **keep** drops the bookmark in from above with a bounce and 3–4 small lapis ribbons fan out upward; a **repost** spins its arrows once around and 2 small lapis arrows circle out; a **send** flies the plane off toward its nose (the top corner it points to; the icon is never mirrored) and lands back, with no particles; a **right answer** pops 4–6 small green ticks; a **won round** (round end, the daily puzzle solved) keeps the confetti of dots, short dashes and small squares (radius 74 pt). A wrong answer has no particles, only the shake. Taking a like, keep or repost off only pops small.
- `shake`: a wrong answer shakes ±14 pt over 0.45 s.
- Haptics (`.sensoryFeedback`): medium impact on keep, like and repost (not on taking them off; none on a send), success on a right answer and on a won or good round (a win, or at least half right), error on a wrong answer, selection when the person taps another tab. The particles and the tap of a like, keep or repost come only from a tap on that control (`MarkButton`); a change from elsewhere (sync, the same couplet in another view) at most pops small.
- Used on: keep, like, repost and send everywhere (reader row, hold menu, whole-poem bar, home card, feed, shared divan, answer sheet): the action's icon move and particles, impact; «رد کن» on home throws the card off to the side with a tilt (it springs back if there is no other card) and the next springs in; the answer sheet's verdict badge pops with ticks and a success tap (a confetti burst for the daily puzzle solved) or shakes with an error tap; the right option pops and a wrong chosen one shakes; matched معنی‌یاب cards pop; right daily letters pop; the score sticker pops and the end-of-round score and points count up, and the score gets a big confetti burst and a success tap only for a win (a duel or challenge won) or a solo round with at least half right, otherwise a plain pop; the selected tab's icon pops.
- **Reduce Motion** (`Motion.variant(reduceMotion:)`): no particles, no wiggle, no spin or fly, no shake and no thrown card (it fades); a pop becomes a 0.2 s scale to 1.05; the press squish shrinks to 0.97 without overshoot; the count-up jumps; haptics stay.
- **Sheets, tabs, covers, menus and rows** (the owner, 24 Nov: «bottom sheets don't feel like bottom sheets», «I still see fade animations»). Fading is only for Reduce Motion (a plain crossfade, `Motion.rises`); everything else moves with `bouncy` and goes away quickly (`Motion.drop`, no overshoot). All in `Motion.swift`:
  - A **sheet** is a normal iPhone bottom sheet: native `.sheet` wherever nothing prevents it, with a visible grabber, the 30 pt corners and a drag down that closes it (`stickerSheet()` in `SheetStyle.swift`; `fitsSheetHeight()` for the height of its content). The only sheet that refuses the drag is the feedback one while something unsent is written: it rubber-bands and then asks (`interactiveDismissDisabled`).
  - A sheet we draw ourselves (the answer sheet after a game answer: its particles and the AI note must leave the sheet's frame, which a native sheet would clip) rises from the bottom with `bouncy` (`Motion.sheet`) while its dimmed background fades in (`Motion.scrim`), and follows the finger (`dragToDismiss`, `SheetDrag.swift`): down follows 1:1, up rubber-bands (at most 40 pt); letting go past 30% of its height, or flicking down at 800 pt/s or more, closes it, anything less springs back with `bouncy`. What «closing» means is decided per sheet: the answer sheet's close is «سؤال بعدی» (the same as its big button; «برگرد» in the daily puzzle), so a drag does that. A tap on its dimmed background does nothing there (a stray tap would skip the verdict).
  - The **tab** page slides in 40 pt from the side of the tapped tab (mirrored in right-to-left: کاوش is to the left of خونه, so its page comes from the left) while the page that leaves slides 40 pt out to the far side, both with `bouncy` and only a short secondary fade (`Motion.tab(incoming:outgoing:)`, `departure`). Tab switches made in code (opening a poet, a chat, launch routes) don't know the direction, so their old page only fades.
  - **Covers** (the reader, a game) are bottom sheets that fill the screen: ONE layer (`CoverLayer`: all of it, background, chrome and content, moves with a single offset) rises from the bottom edge with a firm spring (damping 0.9, so it settles without going past the top; `bouncy` is for small things), no scale, and drops quickly (`Motion.coverOffset`, `coverRise`, `coverDrop`); a new cover is first drawn below the edge and rises only once that mounted layer has been drawn (a 34 ms wait inside its `.task`); starting the rise in the same update as the mounting made the background and the content animate separately, which was the "drawn in pieces" bug. Under Reduce Motion a cover crossfades. The reader is an overlay in `RootView` like the game, not a system `fullScreenCover`. The layer stays mounted while it drops, so what closes with it goes down in the same motion (after «برو بیرون» the question and the game leave together). The tab bar stays underneath while a game rises and leaves once the game covers it. The reader's header (with a grabber) is its handle: a drag down on it follows the finger and closes by the usual 30% / 800 pt/s rule; its content keeps its own scrolling and paging.
  - **Tabs inside a page** (`SegmentedControl`): the highlight slides to the chosen option with `bouncy`, and the page the control swaps (`segmentPage`, with a shared `SegmentPaging`: the section's sort, the divan's grouping, the board's tabs) slides like the tab pages: the new one in from its segment's side, the old one out the other way (`Motion.pageArrival`), a crossfade only under Reduce Motion.
  - **Menus and cards** that appear (the hold menu, an onboarding step) scale up from 0.9 with `bouncy` from where they belong (`Motion.menu`).
  - **List rows** that come or go (a divan couplet taken out or brought back, a friend request accepted or turned down, a chat message that arrives or is sent) scale from 0.9 and slide 12 pt with `bouncy` (`Motion.row`); a chat's first load and older pages do not animate.
  - Kept on purpose: a toast fades when it goes (it already drops in); the count-up and the Reduce Motion press squish use a short ease (numbers and a tiny scale are not movement of a surface); the `.snappy` springs of small switches and scrolls.
- «نگه دار» on the home card keeps in place (it does not throw the card away), so the bookmark drops in and its ribbons fan out instead.

## Decisions by area

**Accounts (row ۱).** No account is needed to read, browse, search, open a fal, listen, play solo games or keep couplets on the phone. Scores, the leaderboard, streaks, games with friends, messages and sync ask for an account when first used (`AccountGate`: a sheet over the current screen; progress made as a guest carries over). Sign-in is Apple or Google only, plus «فعلاً بدون حساب». After sign-in the user picks a username: `a-z 0-9 _ .`, 3–20 characters, live availability check, suggestions, can be changed every 30 days. Onboarding: welcome → taste (poets and moods) → a 30-second jigsaw → account → username → find friends.

**Reading (row ۳).** One couplet at a time (`Poem`) and the whole poem (`PoemScroll`) share the exact same header and mode toggle; switching modes must not move the header. Long-press on a couplet lifts it (`PoemScrollHold`): icon row پسند / بازنشر / بفرست / نگه دار, then a list (meaning of this couplet, read from here couplet by couplet, play with this couplet, copy text). The «آ» sheet (`PoemText`) has font (Parastoo / Parastoo Bold), weight, hemistich layout (staggered / centred), spacing and theme.

**پسند vs نگه داشتن.** پسند is social: friends see it. نگه داشتن puts the couplet in your divan, a private collection. The divan (`Divan`) has search and grouping by poet, topic or newest. A shared divan with a friend (`SharedDivan`) is opened from the chat header.

**Long names.** Poets have a short display name; full names appear on their own pages. In the Explore poet row the label is a fixed width and wraps to a second line under the name; the avatar always stays a circle. Book titles wrap to two lines.

**Pictures that grow over time** (poet portraits now; later book covers, game art and the like). The phone has a default for every item; for poets it is a sticker circle in the poet's colour with the first letter of their name. The real picture comes from the server (api.yebeyt.com on Railway) and, once loaded, is kept on the phone. The list of pictures is asked for on every launch and every time the app comes back to the front (not twice within a minute), so a new picture appears within moments and without an app update, and with no network the saved or default picture shows. The 16 ready portraits in `design/poets` go only to the server, not into the app. Pictures are uploaded with a script at first, later from the admin dashboard. Slice 2 builds Explore with the defaults; slice 4 adds the picture endpoint and loading them in the app.

**Library (row ۲).** All books (search, continue reading, type chips, grid) → one book (cover, continue, random poem, sections) → a section's list (search, sort by number / last letter / most read; read and in-progress marks) → the poem.

**Games (rows ۴ and ۵).** Nine games, each with its own icon: معمای امروز (missing word from letter stickers, 3 tries, streak), جورچین بیت, حدس شاعر (four faces with names), مصراع دوم, از کدوم کتاب؟ (poet shown, pick the book), معنی‌یاب (match words to meanings), گوش کن (recitation with the text hidden; answers are hemistichs, since most poems have no title), مشاعره and بازی رودررو (with friends). Nothing teaches during the timer; after every answer, right or wrong, a sheet shows the full couplet, a one-line meaning, poet and book, with «کل شعر / نگه دار / بفرست» and a big «بیت بعدی». The round ends with a list of its couplets and an invitation to challenge someone (`ChallengeSend`). Leaderboard: plain rows, medals for 1–3, your own row tinted, no podium. Show scores per face; never "x : y" or "۸ / ۱۰" (they reorder in right-to-left text); write «۸ از ۱۰».

**Playing with friends and links (row ۵).** `GameLobby`: pick a game, a turn time (۳۰ ثانیه / ۲ دقیقه / تا فردا), invite friends in the app or share a link. Links are Universal Links on yebeyt.com: `/c/<code>` challenge, `/i/<username>` invite, `/g/<code>` game. Without the app, the web page offers an App Clip to play at once, the App Store, and a visible code; after install the link is matched on the server by code (deferred deep link), with the code as fallback. No account is needed to accept a challenge; the name is asked at the end.

**Invite friends (row ۷).** Tone presets (رفیقانه / شاعرانه / کوتاه), editable text with a مشاعره opener, the personal link, and an avatar item as a reward when friends join.

**Feedback (row ۸).** Shake the phone to open «می‌خوای چیزی بگی؟» with five types. What each sends:

| Type | Screenshot | Other |
|---|---|---|
| باگ دیدم | yes, with a switch | technical info: screen and couplet, mode, recitation position, text settings, network, account state, recent errors, steps before it; optional screen recording |
| یه جاش اذیتم کرد | yes, switch on by default | screen name |
| یه ایده دارم | switch off by default | — |
| یه بازی پیشنهاد بدم | no | text only |
| خوشم اومد | no | text only |

Technical info is shown as one collapsed row «اطلاعات فنی · ببین چیه», only on bug reports. App version and phone model go with every type, silently. Never send text typed elsewhere, messages, phone number, IP or location. Shake can be turned off in settings. Shipping this needs the App Store privacy label (Diagnostics, Product Interaction) and a clause in the privacy policy (on the new website, slice 9; until then the policy text is kept with the feedback slice).

## Build order

One slice per branch, each reviewed before the next starts. The lead confirms the order with the user before starting.

0. **Foundations**: remove the old code; the monorepo layout; the new iOS app (`apps/ios`, iOS 17+, Swift 6) with the `YebeytTests` target; design tokens from `packages/tokens/tokens.json` (colours, the four fonts, sticker card/button/badge/word-sticker styles, dotted background); the new tab bar with empty tabs.
1. **Poetry data and reading** (row ۳): the data pipeline from Ganjoor's repositories into bundled data, the poem models, then the reader: shared header and toggle, whole poem, «آ» sheet, long-press.
2. **Home, Explore, Library** (row ۲).
3. **Solo games** (row ۴), starting with جورچین and معمای امروز, scores kept on the phone; the after-answer sheet; then the other solo games.
4. **New server, onboarding, account gate, username** (row ۱): `apps/server` on Railway with Sign in with Apple and Google, usernames, the poet pictures endpoint (and loading them in the app) and the `packages/api` contract.
5. **Me** (row ۷): profile, divan (with sync), privacy, avatar.
6. **Feedback** (row ۸), with the server endpoint, privacy label and policy text.
7. **Server for friends**: friends, scores and leaderboard, games with friends (live over WebSocket), messages.
8. **Playing with friends and messages** (rows ۵ and ۶), shared divan.
9. **Website and links**: `apps/web` (yebeyt.com, privacy, terms, support, the fallback pages), Universal Links, App Clip, deferred links, invite friends.

After these: the web app, the admin dashboard and Android, each designed first.

**Status (27 Nov).**
- **Done and merged:** slices 0–8, and the part of 9 that is the website (yebeyt.com in Persian and English, privacy, terms, support, the link pages `/c` `/i` `/g`, the AASA file). Also done: the web app (W0–W9, at app.yebeyt.com, all of iOS; see [web-app.md](web-app.md)), the owner's phone fixes through 27 Nov, sign-in on the web, one account per verified email, and the news opt-in. Last TestFlight build: 202611271816.
- **Next, in this order:**
  1. The rest of slice 9: Universal Links (`applinks:yebeyt.com`, the AASA already lists `/c /i /g`), the App Clip `com.yebeyt.app.Clip`, deferred links (clipboard plus a paste button), and invite rewards.
  2. Push notifications (the APNs key is already on Railway).
  3. App Store submission: the listing and review notes are drafted in [app-store.md](app-store.md); age rating, the full privacy label (owner-todo §5, which must now include the email), screenshots, and the owner's review recording.
  4. The admin dashboard, then Android, each designed first.
- **Known small issues:**
  - `CoverUITests` (around line 112, `bar.isHittable` on the games tab) fails about 2 times in 10 on an iPhone SE simulator.
  - The web follow-ups listed at the end of [web-app.md](web-app.md).


**The web app started 26 Nov (owner: web first, at app.yebeyt.com, mobile first, Tailwind + UI SDK + Motion): the plan, the feature list and the slices are in [web-app.md](web-app.md).** The notes below still hold.

**Getting ready for the web app (owner, 25 Nov: "at some point we need to start the web app").** It is the next big piece after the iOS submission (links and App Clip, push, App Store prep). Until then every slice keeps it possible:
- the server API stays client-neutral: fields say what a client may do (e.g. `canPlay`), not which app it is; no iOS-only shapes or copy in responses;
- the contract is `packages/api/openapi.json` (a web client is generated from it), and colours, type and spacing come from `packages/tokens` (already emitted as CSS for `apps/web`);
- sign-in stays Apple and Google only; the web will use Sign in with Apple JS and Google Identity Services against the same `/v1/auth/*` endpoints (needs a web client id and a Services ID later);
- poetry text loads from the pinned Ganjoor commit the app uses, so the web can read the same data without a new server;
- the web app is designed first (boards in `design/canvas`), starting with reading, the divan and the daily games; friends, messages and games with friends follow.


## Settled after the boards (owner, 23 Nov)

- Feedback goes inside the app to api.yebeyt.com.
- Long-press on a couplet works everywhere a couplet is shown (home, games, divan, messages), with the same menu; add it to the map.
- In chat, a system line appears when a friend adds to a shared divan, and the long-press menu has «به دیوان مشترک».
- ~~فال حافظ stays a random Hafez ghazal in the whole-poem view; no separate flow.~~ Replaced on 28 Nov: the owner asked for a fal screen and flow (row ۱۲, see «Empty states and the fal» below).

## Empty states and the fal (owner, 28 Nov: «we forgot to have nice empty states … design the empty states … then design a nice faale haafez screen and flow too»)

**Empty states (rows ۹–۱۱, rules on `EmptyRules`).** Every screen that can have nothing to show is one of six kinds: هنوز چیزی نیست (first time), پیدا نشد (search or filter), تموم شد (done for today), نرسید (no internet or the server failed), حساب لازمه (guest), داره میاد (loading). The rules:
- Always a way forward: one main button, at most one link beside it. Say what it is for; never «متأسفیم» or «خطا», never blame the person.
- The picture is the sticker sheet: dashed empty slots and one sticker on its way in (`design/canvas/emptyart.py`). Title in Lalezar, one or two lines in everyday Persian.
- When something still works without the missing thing (offline, no account), show it right there as chips («بدون اینترنت هم می‌شه: خوندن، بازی‌های تکی، دیوانت»).
- Inside one section of a screen: a small dashed card. When the whole screen is empty: centred.
- No blank screen and no endless spinner: loading shows the screen's shape (`EmptyReaderLoading`), and after 10 seconds a «دوباره» appears. Every full-screen state has a close or back button.
- A search that finds nothing repeats the words in «», offers a fix («شاید منظورت … بود؟») and a «پاک کن».

What each screen shows (copy is on the boards; the code inventory of 28 Nov found where they go):

| Board | When | Main button · link |
|---|---|---|
| `EmptyHomeFriends` | following nobody yet: «تازه‌ها» fills with suggested people and suggested public items (see «Public profiles») | دنبال کن on each person |
| `EmptySearchStart` | search open, nothing typed (no blank screen) | examples and «این روزا زیاد می‌گردن» chips |
| `EmptySearchNone` | search and mood with no result | (suggestion) · پاک کن و از اول |
| `EmptyLibraryNone` | library search or chip with no book (also explains contemporary poets) | همه‌ی کتاب‌ها رو ببین · بگو کدوم شاعر رو می‌خوای |
| `EmptySectionNone` | a section's search with no poem | توی همه‌ی شعرها بگرد · پاک کن |
| `EmptyNotFound` | unknown book, section, poet, mood, person, or a bad link (iOS shows a blank screen today) | برو به خونه · برگرد |
| `EmptyPoemOffline` | a poem not on the phone, offline | دوباره · chips of the bundled books |
| `EmptyReaderLoading` | the reader while a poem loads (blank today) | — |
| `EmptyOffline` | a server screen offline or the server busy (inbox, chat, leaderboard, friends, people, requests, shared divan, person) | دوباره · what works offline |
| `EmptyDailyDone` | today's puzzle solved: countdown to the next one, friends who solved it | یه بازی دیگه · کل بیت رو بخون |
| `EmptyDailyMissing` | no puzzle today (blank screen with no close today) | دوباره · یه جورچین بزن |
| `EmptyGameFailed` | a solo round can't start (listen offline here; جورچین, quiz and match the same with their own line); no silent close | دوباره · games that work now |
| `EmptyBoardNoPoints` | league tab before any points (and a nil league) | بزن بریم |
| `EmptyBoardNoFriends` | friends tab with no friends | پیدا کردن دوست · دعوت با لینک |
| `EmptyBoardNewWeek` | global tab, nobody scored yet this week | بزن بریم |
| `EmptyBadges` | badges and stats of a new player: each locked badge says how to earn it | اولین جورچین رو بزن |
| `EmptyLobbyNoFriends` | lobby with no friends | لینک بازی رو بفرست · پیدا کردن دوست |
| `EmptyGamesFriends` | games tab when no game with friends is going on | مشاعره با یه دوست |
| `EmptyChallengeGone` | a challenge or game link that is over or wrong, and a مشاعره or duel that fails to load (spinner forever today) | خودت یه چالش بساز · برو به بازی‌ها |
| `EmptyPeopleNone` | people search with no match (also the invite picker) | لینک دعوت رو بفرست |
| `EmptyRequests` | no friend requests | پیدا کردن دوست |
| `EmptyFriends` | my friends, none yet (the copy names a button that isn't there today) | پیدا کردن دوست · دعوت با لینک |
| `EmptyInbox` | no conversations | دوستاتو پیدا کن (→ `PeopleStart`) · دعوت با لینک |
| `EmptyInboxGuest` | a guest on the پیام‌ها tab, and every friend screen a guest reaches after «بعداً» on the gate (endless spinners on the web today) | ادامه با اپل / گوگل · فعلاً نه |
| `EmptyChatNew` | a chat with no messages yet (blank today): starters | یه بیت بفرست · مشاعره · فال دونفره |
| `EmptySharedDivan` | a shared divan with nothing in it; with a chip on, its own line («سارا هنوز بیتی نذاشته»), not the empty-divan line | اولین بیت رو بذار |
| `EmptyPickerSheet` | the couplet picker with an empty divan: offers today's couplet. Show «چیزی پیدا نشد» only after the search has finished (no flash) | بفرست |
| `EmptyDivan` | nothing kept yet (also the profile's divan preview) | بیت امروز رو ببین · برو کاوش |
| `EmptyDivanNone` | divan search or chip with no match | توی همه‌ی شعرها بگرد · پاک کن |
| `EmptyDivanOffline` | kept couplets whose poems aren't on the phone: keep them as placeholder cards with poet and place, never «هنوز بیتی نگه نداشتی» | — |
| `EmptyProfileGuest` | the من tab for a guest | ادامه با اپل / گوگل |
| `EmptyInviteNoName` | invite before a username exists | نام کاربری بساز |
| `EmptyFalHistory` | no fal yet | یه فال بگیر |

**Bugs the inventory found (fix with these screens):** a chat with no messages is blank; Section and Library filtered to nothing are blank (iOS); the home feed with no entries has no copy; the lobby with no friends has no copy; a loaded nil league is blank; search and mood stay blank when the couplet index fails (iOS); a nil daily puzzle and a nil جورچین round are blank with no close (iOS); مشاعره and duel spin forever when loading fails; the divan drops couplets whose poems can't load and says nothing is kept; the shared divan's chips reuse the empty-divan line; the couplet picker flashes «دیوانت هنوز خالیه» and shows «چیزی پیدا نشد» before the search ends (iOS); an unknown destination is blank (iOS); a web guest who dismisses the gate gets endless spinners; badges and stats have no line for a new player; a feed card whose poem can't load shows no couplet and «بفرست» does nothing.

**فال حافظ (row ۱۲).** Opened from the کاوش card «باز کن».
- `FalIntro`: a calm night page (deep lapis with light dots): the closed divan, Hafez and a شاخ نبات sticker (the fal's own picture), the old words to Hafez without the oath to God («ای حافظ شیرازی، تو محرم هر رازی. به شاخ نباتت قسم، هر چی صلاحه برام آشکار کن.»), and «نگه دار»: a press-and-hold ring (about 2 seconds, with soft haptics that grow). Letting go early starts over. Also «با یه دوست فال بگیر» and the clock button to past fals.
- `FalOpening`: pages turning while the ring fills.
- `FalResult` (back on paper): the fal's couplet (the ghazal's first) on a big card, «حافظ چی می‌گه؟» (a short plain reading of the ghazal), then کل غزل · بشنو · نگه دار, the next couplets fading out, «کارتش رو بفرست» and «برای یه نیت دیگه».
- `FalGhazal`: the whole-poem view with «بیتِ فالت» marked; the recitation starts from it.
- `FalShare`: a story card (night lapis, the couplet, one line of the reading, yebeyt.com). No name and no intention on it.
- `FalFriend` → `FalPair` → `FalPairResult`: pick a friend (or send a link), both hold at the same time, one ghazal opens for both and lands in their chat. Needs an account (`AccountGate`); the solo fal doesn't.
- `FalHistory`: past fals on this phone only, with day and ghazal; the intention is never written anywhere.
- Works offline (Hafez is bundled). The fal's ghazal is random among the 495 of the main section, as today.
- **Open:** the reading text («حافظ چی می‌گه؟») needs a source: one short reading per ghazal, written by us (or AI-written and checked), kept in the curation data. Until then the card can show the first couplet's meaning from Ganjoor.

**No recitation (owner, 28 Nov):** when a poem has no recitation, the play button isn't shown at all, as the app does today. No toast and no disabled button.

**Building all this:** the work list with files, server changes, acceptance criteria and tests is [build-list-2026-11-28.md](build-list-2026-11-28.md).

## Public profiles and finding friends (owner, 28 Nov)

The owner said «اینجا فقط دوستا نیستن. به نظرم پروفایل‌ها باید بتونن پابلیک یا پرایوت بشن و دیفالت باید پابلیک باشن که بتونیم اینجا چیز میز نشون بدیم. حتی برای کسی که دوستی نداره. مثل اینستا.» About finding friends: «ما شماره سیو نمی‌کنیم ولی ایمیل‌ها رو داریم. باید بتونیم به یه طریقی دوستاش رو از ایمیل ایمپورت کنیم.» The boards are in row ۱۳.

- **Two relations.** Friends are mutual, made by request, and unchanged: messages, games and shared divans stay with friends. **Follow** is new: one-way, and needs no approval for a public profile. The people I follow fill my «تازه‌ها» on home. Following a private profile isn't possible; you send a friend request instead.
- **Public or private.**
  - A public profile shows the face, name, league, streak, favourite poets and badges, plus the likes and reposts and the daily results each setting allows as «همه».
  - A private profile shows only the lock to anyone who isn't a friend.
  - On `PrivacyVisibility`, the پسندیده‌ها و بازنشرها, معمای امروز and دیوان rows each take همه / دوستام / فقط خودم. Likes and reposts are no longer tied to the divan setting.
- **Default.** New accounts choose on `OnbVisibility`, right after the username, with «عمومی» preselected as «پیشنهاد ما». Accounts made before this release stay private and get a one-time card asking them. **Owner, 28 Nov: «عمومی» stays preselected** (asked about GDPR privacy by default and teenagers; chose to keep it). The person still taps «بعدی» on that step, so the choice is seen, and the privacy policy says it plainly.
- **No follower counts.** Following and follower numbers are not shown anywhere, keeping the calm rule from 20 Nov. Ask before adding any count.
- **«تازه‌ها» never empty.** When I follow nobody, or the last 7 days have fewer than 10 items, it adds public items from others, marked «پیشنهاد», and a row of people to follow. People are picked by shared favourite poets, the same league group, or friends of friends, never anyone blocked.
- **Contacts by email.**
  - With the person's permission, the phone reads only its contacts' email addresses, hashes them (SHA-256) and sends the hashes.
  - The server matches them against the verified emails it already keeps and returns people, never emails. Nothing sent is stored.
  - Only accounts with «با ایمیلم پیدام کنن» switched on (on by default) can be found. Apple relay addresses never match.
  - Contacts who aren't here get «دعوت», which opens the share sheet. We never email anyone.
  - The web has no contacts access, so it shows only the invite link.

## A poet's books are books (owner, 28 Nov: «کتاب‌های شاعر رو توی صفحه‌ی شاعر باید به شکل کتاب نشون بدیم … شبیه pill هست که خیلی مفهوم نیست»)

The row of white pills under the poet card is replaced by the same book covers as the library (`gen_poetbooks.py`):
- **One book** (`Poet`, Hafez): one card with the cover, «کتابِ حافظ», the title, «ادامه: …» with progress when there is any, and «باز کن» (opens `Book`). Under it the book's sections as page tiles in a two-column grid: name, count («۴۹۵ غزل»), the book's spine colour on the edge, a chevron; each opens its `BookSection`. Today's rule (one book with more than one section shows the sections) stays; only their look changes.
- **Several books** (`PoetMany`, Saadi): «کتاب‌های سعدی · ۶ کتاب» with «همه» (the library filtered to this poet), and a shelf of covers that scrolls sideways: cover, title (two lines at most), kind («مثنوی»، «نثر و شعر»…). Each opens its `Book`.
- Covers use each book's colour from `tools/ganjoor/curation.json`, as in the library.

## Asking before it hurts (lead, 24 Nov, after the owner: «any action that can be dangerous should have a confirmation»)

The rule: **ask first when an action loses progress or can't be undone; for a small action that is easy to take back, act at once and show a toast with «برگردون» (undo) instead of asking; never ask when nothing is lost.** One sticker sheet asks (`ConfirmSheet` in `apps/ios/Yebeyt/Design/`): a title, an optional line, the safe button («نه», «بمون») first (on the right in right-to-left) and the red one that does it.

- Closing a solo game (the × of جورچین, حدس شاعر, مصراع دوم, از کدوم کتاب؟, گوش کن, معنی‌یاب, also when it answers a challenge) asks «از بازی بری بیرون؟» / «نتیجه‌ی این دور ثبت نمی‌شه.» (the best score, the leaderboard and a challenge's result; points already earned stay) / «برو بیرون» · «بمون», only once the round has started (an answer is given or its clock runs) and its result screen isn't showing. The game clock waits while the question is open. «بازی با این بیت/غزل» from the reader over such a round asks the same question. A duel never asks: leaving its screen doesn't forfeit. The onboarding game, the daily puzzle (every try is kept, it resumes) and مشاعره (turns wait on the server) never ask.
- Friend requests: «درخواستت رو پس بگیری؟» (پس بگیر / نه) and «درخواستش رو رد کنی؟» / «بهش خبر نمی‌دیم.» (رد کن / نه), wherever the buttons are (a person's page, the requests list, people search).
- Sign out: «از حسابت بیرون بری؟» with what really happens: the divan is synced, leaves this phone, and comes back when signing in again (بیرون برو / نه). The warning for an unsynced divan still follows when the last sync failed.
- Closing the feedback sheet (× or a swipe down) with typed text, a screenshot with marks or a recording not sent: «بازخوردت هنوز فرستاده نشده. ولش کنی؟» (ول کن / بمون); while something is written a swipe can't close it. An empty form closes at once.
- Un-keeping a couplet from the divan (wherever it is one tap: the reader, the hold menu, the home card, the feed, the divan, the after-answer sheet) asks nothing: «از دیوانت برداشته شد» with «برگردون». The way back keeps it again, so it counts as kept now (the sync's last change wins).
- «حذف فیلم» in the feedback form asks «فیلم پاک بشه؟» (پاک کن / نه). Leaving the face screen with changes not saved asks «چهره‌ات ذخیره نشده. ولش کنی؟» (ول کن / بمون). «رد کن» on today's couplet acts at once and shows «امروز دیگه نشونت نمی‌دیم» with «برگردون». The username hint under the field says «… · تا ۳۰ روز نمی‌شه عوضش کرد.» (no dialog); the edge swipe back can't leave a face with unsaved changes. When the feedback report already reached the server and only a file failed, closing asks «فیلم یا عکست فرستاده نشده. ولش کنی؟». A toast with «برگردون» stays for 5 seconds (restarted by every new toast), and with VoiceOver until dismissed.
- Still ask (the same sheet, or a choice list for report): «این پیام پاک بشه؟» (delete message), «از دیوان مشترک برداشته بشه؟» / «برای {name} هم برداشته می‌شه.» (بردار / نه; the hold menu's «بردار» on a couplet I added to a shared divan), report, block, remove a friend, delete account, «کم آوردی؟ بازی رو می‌بازی.» (resign مشاعره).

## One account per email (owner, 27 Nov: «if they already have an account with this email, they are the same»; «why not save the emails?»)

Signing in with Apple and with Google using the same email gives one account, on the phone and on the web.
- The server keeps the email: on each sign-in identity (`identities.email`, indexed), lower-cased and trimmed, and only when the provider says it is verified (Google `email_verified`, Apple `email_verified`). Apple's private relay address (`is_private_email`) is kept too: it is verified and deliverable once the domain is registered with Apple, but it never matches a Google address. Every sign-in rewrites it; a sign-in with no verified email keeps the old one. It is never logged. `GET /v1/me` gives the account's own email (the newest sign-in method that has one, or null).
- Only an address the provider vouches for joins accounts: every verified Apple address, but a Google address only when it is `@gmail.com` or the token has an `hd` claim (a Workspace domain), Google's own guidance. Other verified Google addresses are stored and never used to join. An account never gets two sign-in methods of the same provider this way (a recycled address is not the same person).
- A sign-in with a provider identity the server hasn't seen, whose email matches an existing account's identity, adds the identity to that account; no new account is made. Two first sign-ins with one email take turns, so they make one account. With several matches (only from before this) the one with a username wins, then the oldest.
- An identity whose account is still empty (no username yet) moves to the matching account with a username on its next sign-in, and the empty account is deleted with its sessions. «Empty» means nothing beyond the guest carry-over: progress and the divan are merged into the real account (the larger progress values; the later time of each couplet), feedback reports follow the account; privacy settings, name and face are kept only if the real account has none (the empty account's news choice is dropped). An account with anything else (scores, friends, chats, games, challenges, reactions, leagues) is left alone and both accounts stay. Two accounts that both have a username are never merged by themselves.
- Hide My Email at Apple gives a relay address, so it never matches. A setting to link sign-in methods by hand may come later.
- An account made before this needs one more sign-in with its first method before a second method can join it.
- **News by email is opt-in, off by default** (`users.news_opt_in_at`, null is no; `GET /v1/me` has `newsOptIn`, `PUT /v1/me/news` with `{ optIn }` changes it). The switch «خبرهای یه بیت رو برام ایمیل کن» is in settings, on iOS and on the web (built in a follow-up slice). Every such email has a way to stop it. Mail about the account itself needs no opt-in. Before any email is sent, `yebeyt.com` and `hello@yebeyt.com` must be registered at Apple (owner-todo §4), or relay addresses get nothing.
- The email and the choice go when the account is deleted. The privacy policy (both languages) says what is kept and why.

## The public website (owner, 30 Nov: «باید یه صفحه‌ی پابلیک هم داشته باشیم که بشه روش سئو کرد … ازونجا باید بشه اپ رو از استورها دانلود کرد یا اینکه توی وب بازی کرد»)

- yebeyt.com becomes a real site that search engines index, in the app's sticker style. Its pages: the home, a page for each poet, a page for each poem (text, meaning of each couplet, recitation), the fal played on the page, and the games.
- Every page has two ways forward: install the app (App Store; Android «به‌زودی») or play on the web (app.yebeyt.com).
- app.yebeyt.com stays the app on the web. Its reader and library pages point their canonical at the yebeyt.com page for the same poem, and its personal pages are kept out of search.
- Poem pages add what Ganjoor doesn't have (our introductions, «حافظ چی می‌گه؟», the game for the poem, related poems) and always say the text and recitations come from Ganjoor. Meanings Ganjoor marks as written by AI keep that label.
- The fal on the site keeps nothing; the history and the fal with a friend stay in the app.
- What to build, slice by slice: [build-list-website-2026-11-30.md](build-list-website-2026-11-30.md).
- Answered 1 Dec: the site counts visits with our own Umami on Railway, through yebeyt.com's own server (no cookie, no IP, nothing personal; the privacy page says so), and the lead writes our two-paragraph introduction of every poet, which the owner reviews (`tools/ganjoor/intros.json`).

## Still open (ask the user)

- Public profiles: should any follower count ever show?
- The fal's reading text («حافظ چی می‌گه؟»): who writes the 495 short readings.
- A full end-of-round screen per game (for now `ChallengeSend` covers it).

## Decisions the lead made while the owner was away (please check)

The owner asked the lead to keep going alone. These were not settled on a board or with the owner; change any of them.

- **Poetry data:** built from `ganjoor-data` pinned to one commit (`tools/ganjoor/build.py`). Hafez's ghazals, Khayyam's quatrains and Baba Taher's dobeytis are bundled (about 3 MB); every other book loads from Ganjoor's repository on first use and stays on the phone. Editor notes (`Comment` verses) are not shown.
- **Reader counts:** «۲ از ۹» instead of the board's «۲/۹» (the no-slash rule).
- **Before the server exists:** پسند and بازنشر are kept on the phone without counts; نگه دار keeps the couplet in the divan on the phone; بفرست opens the iOS share sheet with the couplet and yebeyt.com. With the server (slices 4 and 7), پسند/بازنشر ask for an account when used and show counts.
- **Game buttons in the reader** (header and «بازی با این بیت») switch to the بازی tab until slice 3 starts a game with that couplet.
- **Whole-poem bar:** بفرست and نگه دار act on the couplet nearest the top of the screen.
- **«بیشتر بخون»** in the meaning card expands the card when the meaning is longer than three lines. Word glosses (dotted words) wait for a data source.
- **Text sheet:** the weight switch only works for Parastoo (the only font with a bold file). Defaults are the board's selected options.
- **Copy not on any board:** «شعر باز نشد» with «دوباره» when a poem fails to load; «خوانش باز نشد» when a recitation fails.
- **Recitation follows the reader (owner's phone test):** the recitation is the poem's first one on Ganjoor. Play starts at the couplet being shown (the page in couplet mode; the one nearest the top in the whole-poem list), so a couplet opened from the divan, search or a hold menu is read from that couplet, not from the top; a resume after a pause continues where it paused. While it plays or is paused, moving to another couplet by hand (swipe in couplet mode, a tap on a couplet in the whole-poem list, «بیت به بیت، از همین بیت») moves the audio to that couplet's start and keeps playing or staying paused; scrolling the whole-poem list doesn't. The page following the audio never moves it. This needs the recitation's timing file (`inSyncWithText`); without it play starts from the top and the audio is not moved. No screen outside the reader starts a recitation; they open the reader at the couplet. The گوش کن clip is unchanged by this (its end is below).
- **Railway:** the project is renamed `yebeyt`. The old `api` service keeps running on api.yebeyt.com until slice 4 replaces it.
- **Library content:** `tools/ganjoor/curation.json` holds the poets (short name, tag, city, century, colour, a short bio in everyday Persian), the books (Ganjoor path, everyday title, type for the Library chips, cover colour, one-line blurb) and the six moods. It was written by an agent from Ganjoor's own descriptions; please read it through. Nima, Forough, Sohrab, Akhavan, Shamlou, Simin Behbahani and Qeysar Aminpour are not in Ganjoor's data (still under copyright), so the Explore poet row uses classical poets after Hafez, Saadi and Molavi; «معاصر» books come from Bahar, Iraj, Parvin, Shahriar, Rahi and others. 99 books from 48 poets for now.
- **Popularity («پرخواننده»):** until our server counts reads, a poem's popularity is the number of recitations Ganjoor has for it (`/api/audio/published`, counted by the pipeline).
- **Home and Explore before friends exist:** the friends sections («دوستات» on home, «پرطرفدارها» on Explore) stay hidden until slice 7.
- **Mood chips** open a list of couplets from the bundled books that contain the mood's words; tapping one opens the reader there. **Search** results (no board yet) are grouped as poets, books and couplets, in the same row styles as the Library.
- **فال حافظ** (until 28 Nov, no flow): «باز کن» opens a random Hafez ghazal in the whole-poem view. Now designed as row ۱۲; see «Empty states and the fal».
- **دنبال کن** on a poet and the bookmark on a book are kept on the phone.
- **Poet pictures** are the default sticker circles until slice 4.
- **Owner's answers (23 Nov):** contemporary poets stay out until there is a source or permission. Slices are merged and pushed when the reviewer calls them clean. The old Railway `api` service and its Postgres (1.0 data) are deleted once the new server runs. hello@yebeyt.com (Zoho) is the public contact address; accounts@ksco.nl (Google) is the support email on Google's consent screen.
- **Left for the owner (another laptop, the corporate proxy blocks gcloud here):** in Google Cloud project `beyt-515410`, rename the display name to yebeyt and set the consent screen (name «یه بیت», domain yebeyt.com, privacy and terms links); check the existing iOS OAuth client for `com.yebeyt.app`. In App Store Connect and the developer site, check the app record and Sign in with Apple for `com.yebeyt.app`.
- **Game deck:** the pipeline bundles a deck of well-known couplets for the games, taken from the most-recited poems of the curated poets, keeping couplets that have a Ganjoor meaning (the after-answer sheet needs it). `tools/ganjoor/glossary.json` (AI-written, please read) gives the words for معنی‌یاب and the dotted words in the reader.
- **Scores before accounts:** points and the streak are kept on the phone (slice 4 asks for an account and carries them over). Points: quiz answers 20 + 2 per second left; جورچین 20 per word placed plus 1 per second left in the round; معنی‌یاب 10 per pair; معمای امروز 100 / 70 / 40 for the first / second / third try; a hint costs 20 (۵۰:۵۰, the جورچین bulb) except «یه حرف» in معمای امروز, which costs 30. The streak counts days in a row the daily puzzle was solved, by Tehran date; the puzzle is the same for everyone that day.
- **گوش کن clip ends before the next hemistich (owner's phone test):** the clip is the first hemistich, but it stops 0.8 s before the second hemistich's mark (never shorter than 1.2 s) and its volume fades to nothing over the last 0.25 s (`ListenClipRange`). Ganjoor's marks are approximate: on 30 Hafez ghazals the second hemistich starts a median 0.4–0.6 s before its mark (a tenth of them 1 s or more before), so ending at the mark played its first word and gave the answer away; 0.8 s lands in the silence between the hemistichs most often, and the fade hides a stray syllable. Marks are sometimes early too (about a fifth), so a few clips lose the last syllable of the first hemistich; this margin rule is now only the fallback (next line).
- **گوش کن clip ends come from the real silence (precomputed):** at data-build time `build.py --refresh-clips` finds, for every Hafez couplet of the game deck, the silence between the hemistichs in the actual mp3 of the recitation the app will use (the poem's first one in sync with the text, as `ListenLoader` picks) and stores `{recitation, start, end}` (times only, never audio) in `tools/ganjoor/clips.json` and in `games.json` (`clip`). The clip ends 80 ms after the silence begins (energy in 20 ms windows, the quietest pause of at least 120 ms that stays 15 dB under the voice, ending within 1.6 s before the second hemistich's mark to 0.3 s after) and starts earlier than Ganjoor's mark when the voice starts before it (at most 0.8 s). The app plays that range when the recitation id Ganjoor returns now is the one measured, else the margin rule above; the 0.25 s fade is kept for margin-rule clips, while a measured clip fades over only its last 80 ms, which lie inside the silence, so the voiced last syllable is never faded (`ListenClipRange.fade`, `measuredFade`). On the deck's 200 Hafez couplets 188 got a clean silence and 12 keep the margin rule; on those 188 the old rule would have played the next hemistich in 44 (23%) and stopped before the last syllable in 32 (17%).
- **Hidden until friends, links and the leaderboard exist (slices 7–9):** «سلام <name>!» until there is an account, «۳ تا از دوستات حلش کردن», the مشاعره card, «+ بازی با دوست», the leaderboard link, and the challenge card on the end-of-round screen (until links exist it shows the round's couplets instead). «سطح بعد» in گوش کن and «چطوری بفهمی؟» in از کدوم کتاب wait for content.
- **Game entry points:** «بازی با این بیت» starts جورچین with that couplet; «بازی با این غزل» starts جورچین with that poem's couplets; «بازی با بیت‌های <poet>» starts مصراع دوم with that poet only. گوش کن needs the network; when the recitation can't load it says «خوانش باز نشد» and goes back.
- **Server deployed (23 Nov):** Railway project `yebeyt` now has only `server` (the new backend, built from `apps/server/Dockerfile`; the service is connected to the GitHub repo and `main` deploys by itself; the infrastructure is in `.railway/railway.ts`) and a new empty Postgres. The old `api` service and its Postgres (1.0 data) are deleted. The Apple key, team and bundle ids and the Google client id were copied from the old service; `JWT_SECRET` and `ADMIN_TOKEN` are new (only in Railway). 11 poet portraits are uploaded. It answers at https://server-production-98f46b7e.up.railway.app.
- **One DNS change for the owner (Cloudflare):** set the `api` CNAME of yebeyt.com to `1kdy3n7t.up.railway.app` (it still points at the deleted service's `al3flpv4.up.railway.app`). The verification TXT record is already right. Until then api.yebeyt.com doesn't answer.
- **AI-written meanings:** Ganjoor marks many meanings «هوش مصنوعی:». The pipeline strips that label from the text everywhere and keeps an `ai` flag; the owner chose (23 Nov) a small sparkle next to the meaning's heading («معنی» in the reader, «یعنی چی؟» on the after-answer sheet) only on AI-written meanings; tapping it says «این معنی با کمک هوش مصنوعی نوشته شده».
- **Find friends (OnbFriends):** «از دفترچه‌ی تلفن» can't work, because accounts are Apple or Google only and hold no phone numbers. For now the screen shows only the invite link; finding friends by username comes in slice 7. Decide whether contacts matching should exist at all.
- **Account gate copy:** «برای پسند و بازنشر یه حساب لازمه» and «برای پیام دادن به دوستات یه حساب لازمه», following the board's «برای مشاعره با دوستات یه حساب لازمه».
- **Me (row ۷), decisions for slice 5** (questions for the owner are in `owner-todo.md`):
  - Everyone starts with the board's face (`Avatar`); the «من» tab shows it. The Avatar screen offers the parts and accessories on the board; skin, hair and background are colour choices from the tokens, and eyes and mouth have three simple variants each until the owner designs more. Locked items show their unlock rule from the board («۵ برد توی «از کدوم کتاب؟»», «لیگ سخن‌دان», «۷ روز پشت‌سرهم»); league items stay locked until leagues exist (slice 7).
  - Level (the «سطح» card) comes from total points: نوآموز 0, بیت‌خوان 500, غزل‌باز 2000, سخن‌دان 5000, استاد سخن 12000.
  - Badges: «۷ روز» (7-day streak), «اولین مشاعره» (slice 8; shown locked), «حافظ‌شناس» (50 right answers on Hafez couplets), «۱۰۰ بیت» (100 couplets read). Locked badges are grey. «همه» opens a list of all badges in the same style.
  - «شاعرِ محبوب» is the poet with the most kept couplets, then the most read. The friends count («۱۲ دوست») and the shared-divan row in the divan wait for slice 7/8.
  - Divan «موضوع» groups by the first mood (from the curation's mood words) a couplet matches, else «بقیه». Cards show «<short title> · <relative day>» («امروز», «دیروز», «هفته‌ی پیش», then the date).
  - The divan syncs with the server when signed in (last change per couplet wins), and stays on the phone for guests.
  - Privacy settings are saved on the phone and on the server; most take effect when friends and messages exist (slices 7–8). Defaults are the board's selection.
  - The gear on Profile opens a Settings screen (no board): account (name, username, sign out, delete account), text settings, privacy, about (version, licences, privacy and terms links). Deleting asks once more («حسابت و همه‌ی چیزهایی که جمع کردی پاک می‌شه. مطمئنی؟» with «پاک کن» and «نه»). A guest sees «ورود با اپل یا گوگل» instead of the account rows.
  - A guest's Profile shows the default face, «مهمان» as the name and a «ورود» button (opens the account gate).
  - InviteFriends needs an account (the link has the username). The «با لینک تو اومدن» list and the reward progress wait for links (slice 9). «استوری» shares an image of the opener couplet through the share sheet.
  - Signing out syncs once more, then clears what belongs to the account from the phone (divan, face, privacy, likes and reposts, queued scores). Likes, reposts and scores sync with the server and each queued item carries its account, so nothing is sent as another account's. If the last sync (divan, likes, scores) fails, a sheet warns «همه‌ی بیت‌هات هنوز به حسابت نرسیده. اگه الان خارج بشی، از این گوشی پاک می‌شن.» with «خروج» and «بمونم».
  - A «برد» in از کدوم کتاب؟ (for «تاجِ شاهنامه») is a round with at least 7 right answers of 10.
  - The invite screen's reward sentence is hidden until rewards exist (slice 9); the privacy footer says «بیت‌هایی که نگه می‌داری رو فقط دوستات می‌بینن، اگه بخوای.» until per-couplet privacy exists.
- **Friends and leagues, decisions for slice 7** (questions in `owner-todo.md`):
  - (Replaced on 24 Nov by friend requests, below.) People are found by username search and by the invite link.
  - Scores are reported by the phone after each round (each with a round id so a retry doesn't count twice) and capped per game on the server; the daily puzzle result is reported too (for «۳ تا از دوستات حلش کردن» and the streak).
  - Weekly leagues, Saturday to Friday by Tehran time, in groups of up to 30. Tiers use the level names: نوآموز, بیت‌خوان, غزل‌باز, سخن‌دان, استاد سخن. The top 5 move up and the bottom 5 move down at the week's end. Everyone starts in نوآموز. «همه» on the leaderboard is the global weekly list of people who allow it (`inGlobalLeaderboard`).
  - پسند and بازنشر are stored on the server for signed-in users; friends see them in their home feed («دوستات»), subject to the privacy settings.
  - On the league board, people in your group who aren't your friends and who keep out of the global list show as «یه نفر» with their points, without name or face.
  - A friend's likes and reposts appear in your feed only when their «بیت‌هایی که نگه می‌دارم» setting is «دوستا»; their solved daily appears when «نتیجه‌ی معمای روز» is «دوستا».
  - The daily puzzle scores once per Tehran day and the onboarding game once per account; a profile shows the league and the week's points only to friends, or to anyone when the person allows the global list.
- **Messages, decisions for slice 7b:** one-to-one chats only. Who can start one follows «بهم پیام بده» (همه / دوستا). Messages are text (up to 1000 characters), a sent couplet with an optional note, game invitations and system lines; «دیده شد» from read receipts; «آنلاین» only when the person allows it. New messages arrive live over a WebSocket while the app is open; push notifications wait for an APNs key. Anyone can block or report a person or a message (App Store rule 1.2); a blocked person can't message, follow or invite you. A shared divan is between two friends; each item keeps who added it and when, an optional note, and the two people's likes; adding one puts a system line in the chat.
- **Playing with friends, decisions for slice 7c:**
  - مشاعره: two players take turns; each couplet must start with the last letter of the previous one (letters compared without diacritics, with آ as ا, ي as ی, ك as ک, ۀ and ة as ه, ئ as ی), and no couplet may repeat in a game. A couplet is picked from your divan or the library, or typed; the server checks it against Ganjoor's text (a typed couplet must match one). Each accepted couplet is a point. Turn time is the lobby's choice (۳۰ ثانیه / ۲ دقیقه / تا فردا); running out of time or «کم آوردم» ends the game and the other player wins.
  - بازی رودررو: live, five rounds, eight seconds each, one question per round from the game deck (مصراع دوم, حدس شاعر or از کدوم کتاب); the first right answer wins the round. Both players must be online; afterwards both see the couplets with their meanings.
  - جورچین and حدس شاعر with a friend are challenges: the same ten couplets, scores side by side («۸ از ۱۰»). A challenge has a four-character code (`yebeyt.com/c/<code>`); anyone can play it without an account and leaves a name at the end.
  - Game invitations arrive as a message in the chat.
  - The catalog's مشاعره subtitle is «با دوست · تا وقتی کسی کم بیاره», dropping the board's «یا «یه بیت»» because there is no bot opponent.
- **Friends in the app, decisions for slice 8a:**
  - «پیدا کردن دوست» (home) opens a people search by username, with «دنبال کن» on each row; OnbFriends shows the same search under the invite card.
  - Another person's page (no board) uses the Profile layout without the private parts: face, name, @username, friends count, league, «دنبال کن» / «دنبالش می‌کنی», «پیام بده» (when allowed), and the ⋯ menu with «بلاک» and «گزارش».
  - The friends sections hidden until now appear for signed-in users: «دوستات» on home (the feed), «۳ تا از دوستات حلش کردن» on the daily card, the leaderboard link on the بازی tab, the greeting «سلام <name>!», the friends count on Profile.
  - Scores and the daily result are sent to the server after each round when signed in (queued while offline). Likes and reposts sync with the server; signing out then clears them like the rest of the account's data.
  - Joining a game always goes by its id from the invite, never by the code in an old message.
- **Messages in the app, decisions for slice 8b:** the پیام‌ها tab's compose button opens the people search (pick a person, then the chat); a person's page «پیام بده» opens the chat when the server says it's allowed. A message the server refuses stays in the chat marked «نرسید» (no retry; the text stays in the composer). A new message while you're scrolled up shows a «پیام تازه» pill instead of jumping. Game invitations count as unread like other messages; game lines other than invitations, and system lines other than «… یه بیت به دیوان مشترک اضافه کرد», appear with slice 8c. «به دیوان مشترک» in the long-press menu asks which friend, then takes an optional note.
- **Website and links, decisions for slice 9:**
  - `apps/web` is a small Next.js site on Railway (service `web`, domain yebeyt.com), in the sticker look with the same tokens: home, privacy, terms, support, and the link pages `/c/<code>` (the `ChallengeWeb` board), `/i/<username>` and `/g/<code>`. It serves `/.well-known/apple-app-site-association` for Universal Links (`/c/*`, `/i/*`, `/g/*`) and the App Clip.
  - Persian and English pages are separate: Persian at `/`, `/privacy`, `/terms`, `/support`, English under `/en` (`/en`, `/en/privacy`, `/en/terms`, `/en/support`). Each has a language switch in the top bar and hreflang links. The English URLs are the ones given to App Store Connect (`/en/privacy`, `/en/support`) and Google's consent screen (`/en`, `/en/privacy`, `/en/terms`) (Universal Links stay `/c/*`, `/i/*`, `/g/*` only).
  - Deferred links without fingerprinting (no IP, per the privacy rules): the link page's App Store button first copies the link to the clipboard; on first launch the app checks whether the clipboard holds a yebeyt.com link (`detectPatterns`, which shows no prompt) and then offers a paste button to open it. The code printed on the page is the fallback («کد چالش»).
  - The App Clip plays one challenge (جورچین or حدس شاعر) without an account and offers the full app at the end.
  - The privacy policy is rewritten for 2.0 from the decisions here (accounts, divan sync, friends and messages, feedback, reports, no tracking); the owner checks the final text.
- **Friend requests replace following (owner, 24 Nov):** people are not followed any more; friendship needs a request and its acceptance. On someone's page: «درخواست دوستی» → «درخواست فرستادی» (tap to cancel) · a received request shows «قبول» / «رد» · friends see «دوستین», with «حذف از دوستا» in the ⋯ menu. Rejecting is silent: the sender isn't told, their request just disappears, and they may send a new one at any time (only a general hourly limit against spam). Incoming requests show as a «درخواست‌های دوستی» row with a count at the top of پیام‌ها, and the tab badge counts them too. Everything that said "friends = mutual follows" now means accepted friends: the feed, the friends leaderboard, shared divans, «دوستا» privacy settings, daily results, game invites. Following a poet («دنبال کن» on the poet page) stays. The board's «دنبال کن» / «دنبالش می‌کنی» on people (OnbFriends, search) become «درخواست دوستی» / «درخواست فرستادی».
- **The demo friend «یه بیت» (owner, 24 Nov):** one built-in account (username `yebeyt`, name «یه بیت», flagged `users.is_house`, made by a migration, no Apple or Google identity, so nobody can sign in as it). Why: App Review has to try friends, messages, report and block alone, and sign-in is only Apple or Google, so we cannot hand the reviewer a second person; a real user may add it as a first friend too. It is found in the people search like anyone; a friend request to it is accepted at once; a message to it (text or couplet) gets one couplet back after one to two seconds, picked from 30 well-known couplets of the game deck and never the same as its last reply there (at most one reply in 2 seconds and 30 a day per person, then silence; none while blocked). Block, report and deleting an account work as with anyone. It never appears in leaderboards, leagues, the feed or daily results, and cannot be invited to a game (the invitation is skipped as `not_found`). Messages to it need a friendship first, as «بهم پیام بده» is «دوستا» by default; the server marks it `canPlay: false` in `/v1/me/friends`, in people search and in a chat's `other`; the iOS lobby and challenge card leave it out of their pickers, and its chat hides the game chips («مشاعره», «بازی رودررو») but keeps «بیت بفرست» and the rest (a direct invitation is still skipped as `not_found`); the friends list, chat and profile show it as anyone.

