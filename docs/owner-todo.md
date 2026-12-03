# Owner to-do

Only what is still open. These need accounts or devices the agents don't have here (the corporate proxy on this laptop blocks Cloudflare, `gcloud` and the simulator's network). What's already done is listed at the end. Checked by the lead on 2 Dec.

## 0. Now (2 Dec): in this order

1. **Use the TestFlight build made on 3 Dec after the reciter credit** (the newest 2.0.0 build in TestFlight; the lead attaches it to the App Store version). It has the friend-request fixes, push notifications and «با صدای …» on every recitation.
2. **The screen recording for App Review** (the only App Store step left for you), then say «submit»:
   1. Use a **second account** for it (a Google account you don't use, or another Apple ID), because the recording ends by deleting the account.
   2. On the phone: delete yebeyt, install it again from TestFlight (so onboarding shows), turn on Do Not Disturb, open Control Center → Screen Recording.
   3. Record in one take, slowly (3–5 minutes):
      - launch; go through onboarding without signing in;
      - خونه: today's couplet, «نگه دار»;
      - کاوش: open a Hafez ghazal, open a couplet's meaning, play the recitation for a few seconds (show «با صدای …» under the title);
      - کاوش → فال حافظ: hold the ring until the divan opens, show «حافظ چی می‌گه؟»;
      - بازی: play a little of معمای امروز or جورچین بیت;
      - من: sign in (with the second account), pick a username, choose «عمومی»;
      - خونه → «پیدا کردن دوست» → search `yebeyt` → open its page → «دوستی بخواه» (accepted at once) → «پیام بده» → send a message and wait for its couplet reply (when «وقتی دوستت جواب داد خبرت کنیم؟» appears, tap «آره» and allow notifications);
      - on yebeyt's page: ⋯ → «گزارش» (show the form, send it), then ⋯ → «بلاک» → confirm;
      - من → تنظیمات → «پاک کردن حساب» → confirm; show that you're signed out.
   4. Upload it yourself in App Store Connect with the screenshot of Ganjoor's reply (the steps are in the lead's message of 3 Dec), then say «submit».
3. **Your own Apple ID:** link it to your Google account (§1c).
4. **Close the old App Store Connect tab** in Chrome if it asks «Leave site?»: choose Leave (it holds a stale, unsaved copy of the localizations; everything is already saved from another tab).

## 1b. The web app (app.yebeyt.com)

All of iOS is on the web now (27 Nov). Sign-in is on: the Apple Services ID `com.yebeyt.web` and the Google web client are set on Railway (27 Nov). Since 1 Dec, the web also has the fal (`/fal`, with its history), فال دونفره, public and private pages, and the empty screens; try them as on the phone (§2, build 202612011344).

- **Sign in on the web** with Apple and with Google, on the phone and on a computer, then pick a username. Tell the lead if either fails, with a screenshot.
- **Try it on your phone** (Safari, and add it to the home screen):
  - Onboarding on the first visit.
  - Today's couplet: keep it, or «رد کن» and then «برگردون».
  - A poem: swipe up and down, play the recitation, hold a couplet.
  - Every solo game. In «گوش کن», does the clip stop before the second line?
  - Kept couplets in من → دیوان.
  - Settings → «بازخورد» → send a bug with a screenshot. Check it in `GET /v1/admin/feedback`.
- **On a computer** (Chrome): the side rail, two panes in پیام‌ها, the keyboard in the reader (←/→) and in the daily puzzle, and a screen recording from the bug form (Chrome only lets you pick this tab).
- **After sign-in works:** a friend request with the second account, a message (it should arrive live on the phone app too), a مشاعره and a duel between the web and the phone, and a challenge link opened as a guest in a private window.

## 1c. An Apple ID that already used yebeyt without an email

Only if you (or a tester) signed in with Apple before the email was asked for, then made a second account with Google. Apple asks to share the email only the first time an app is authorized, so the old authorization keeps sending no email. To make Apple ask again:

1. **iPhone:** Settings → your name → Sign-In & Security → Sign in with Apple → یه بیت → **Stop Using Apple ID**.
   **Web:** account.apple.com (appleid.apple.com goes there) → Sign-In and Security → Sign in with Apple → یه بیت → Stop Using Apple ID.
2. Sign in with Apple again in yebeyt. Apple now asks and offers the email: choose **Share My Email** (not Hide My Email) so it matches the Google account's address.
3. The wording was not checked on a device with iOS 26 (iOS 18's is above); if the menu differs, tell the lead.

The other way, with no Apple reset: in the app, من → تنظیمات → «حساب‌های وصل» → «وصل کن» on the missing one.

## 2. Test on a real phone

These can't be tested in the simulator here (build from Xcode onto the phone):

- A recitation plays and the reader follows it (Hafez, any ghazal, ▶).
- Universal Links (the app now has `applinks:yebeyt.com`; Associated Domains was switched on for `com.yebeyt.app` on 24 Nov, and if a build says the profile lacks it, turn it on again for the App ID in the developer portal): make a مشاعره in the lobby, send its `yebeyt.com/g/<code>` link to another phone in Messages and tap it: the app opens and joins the game (with no account, the gate comes first). `yebeyt.com/c/<code>` opens the challenge. The site's `/.well-known/apple-app-site-association` must be served after the deploy.
- «ادامه با اپل» signs in, and then the username step. (Google ✅ 24 Nov: sign in, save a couplet, sign out and in again, the couplet is still there.)
- Push notifications (needs the server with this change deployed; Push Notifications and the `APNS_*` variables are already set): on two phones, one build from Xcode (sandbox) or TestFlight (production), sign in, send a friend request: after it our question «وقتی دوستت جواب داد خبرت کنیم؟» comes up once, «آره» shows the system's. Then a friend request, a message (the alert says «پیام تازه», never the text), a مشاعره move and a game invitation each bring a notification, and a tap opens the right screen; none comes for the chat that is open. If nothing arrives, check the Railway logs for `push refused` lines (`BadDeviceToken` means a TestFlight token went to the sandbox host or the other way round).
- Poet pictures appear on Explore (Hafez, Saadi, …) after a moment online.
- Feedback: shake the phone on any screen and the sheet opens; the «بازخورد» row in settings opens it too. Send a bug with a screenshot and a screen recording («دوباره انجامش بده، ما فیلم می‌گیریم»): iOS asks once to allow recording, then the red «در حال ضبط · تموم» pill shows. The simulator gives ReplayKit no frames, so recording can only be tested on a real phone. The report should appear in `GET /v1/admin/feedback` with the screenshot and the recording.
- Shake while typing in chat opens feedback; in a screen recording the keyboard's suggestion bar doesn't show your words (tell the lead if it does).
- VoiceOver and the recording pill: start a screen recording from the bug form with VoiceOver on; the focus jumps to the red pill, and a double-tap stops the recording. Try it inside a game too (the pill must still be reachable and the form comes back).
- With a second account (another phone, or a friend): send a friend request and accept it, send a message, and play a game together.
- Build 202611241909 and later: in «بیت جورچین» a dragged word follows your finger; nothing hides under the tab bar; poet pictures are the new bold portraits and refresh on every launch.
- Recitation: press play on any couplet and it starts there; swipe to another couplet (or tap one in the whole poem) and the audio jumps there. Tell the lead if starting feels slow on mobile data (the audio loads in a precise mode now).
- Feel: like, keep, repost, send and right answers each have their own pop-up and a light tap; a win gets confetti; try with Settings → Accessibility → Motion → Reduce Motion on too.
- Confirmations: leaving a started game, cancelling or rejecting a friend request, signing out, closing unsent feedback ask first; removing a couplet from the divan and «رد کن» on today's couplet show «برگردون».
- The «یه بیت» demo friend: search `yebeyt`, send a request (accepted at once), send a message (it answers with a couplet).
- Build 202611242331 and later: back/close rows stay pinned at the top while you scroll; every bottom sheet shows a grabber and closes with a drag down; tabs slide, the reader springs up, lists spring instead of fading. Invite links on yebeyt.com show your own avatar.
- Build 202611260306 and later: in «گوش کن» the clip stops before the second line starts (tell the lead if one gives the answer away); the games tab is a grid of boards; the «یه بیت» friend has no game chips in its chat; in chat, drag down or tap outside to close the keyboard, and shake works with the keyboard open; removing your couplet from a shared divan disappears for both people; on a small phone (SE) the daily puzzle and onboarding fit without scrolling and the back swipe works from the edge.
- Build 202611271816 and later: من → تنظیمات shows your email (a «Hide My Email» address shows as «مخفی (اپل)») and the switch «خبرهای یه بیت رو برام ایمیل کن», off by default; turning it on stays after reopening. Signing in with Apple after Google (same email) lands in the same account.
- **Build 202612011344 and later** (the design changes of 28 Nov, on TestFlight 1 Dec). These matter most before the App Store:
  - **Empty screens:** a fresh install (or a new account) shows the drawn empty states in دیوان, پیام‌ها, دوستا and the games, each with its button.
  - **Poet books:** a poet's page (کاوش → حافظ) shows the books as covers.
  - **Fal:** «فال بگیر», say the wish in your heart, hold the ring for 2 s; the ghazal opens with «حافظ چی می‌گه؟». The past fals are in its history.
  - **فال دونفره** (needs a second account that is your friend): start it from the chat, both hold together for 2 s, and the same ghazal opens on both phones. Letting go resets it for both.
  - **Public and private page:** a new account chooses «عمومی» or «خصوصی» right after the username. From another account, a public page can be followed and shows its likes; a private one shows only a lock and «دوستی بخواه». Switching to private (من → تنظیمات → حریم خصوصی) asks nothing yet; tell the lead if it should.
  - **«از مخاطبات»** (پیدا کردن دوست): iOS asks for contacts once, the list shows who is already on yebeyt, and the others with an invite. **Nobody has tried this on a real phone yet.** «با ایمیلم پیدام کنن» in privacy turns it off for you.
  - **The game invite bug you found:** «بساز و دعوت کن» with nobody picked opens the friend list first. The waiting screen has invite and share. A `yebeyt.com/g/…` link opens the game in the app, and a `yebeyt.com/i/<username>` link opens that person's page. A friend can't be invited twice to one game.
  - **Links in chat:** tapping a challenge or game link inside a message opens it.

- **Build 202612020053 and later** (account linking, 2 Dec; nothing of it has been tried on a real phone yet):
  - من → تنظیمات → «حساب‌های وصل» lists the sign-in you used, with its email (a hidden Apple address shows as «مخفی (اپل)»).
  - «وصل کن» on the other provider: a sign-in with no account of its own is linked; one that already has an account with a username shows a sheet naming that account and the way out.
  - Sign out, then sign in with the other provider: you land in the same account.
  - A fresh install: sign up with the other provider and, on the username step, «قبلاً با گوگل/اپل حساب ساختی؟» → «وصل کن»: you land in your existing account and onboarding is skipped.
  - «جدا کن» (only with two linked) asks first, then leaves one way to sign in.
  - «آمار استفاده» in من → تنظیمات → حریم خصوصی can be switched off.

## 3. Read when there's time

- The lead's decisions in [yebeyt-2.md](yebeyt-2.md) («Decisions the lead made while the owner was away»).
- `tools/ganjoor/curation.json` (poet bios and book blurbs) and `tools/ganjoor/glossary.json` (word meanings): both written by an agent; please check the Persian.

## 4. App Store Connect: what's there and what 2.0 needs (checked 24 Nov, updated 1 Dec)

The lead is logged in to App Store Connect in the agent browser and uploads TestFlight builds from this Mac with Xcode (no API key needed). The lead asks before anything that can't be undone: submitting for review, releasing, deleting, agreements, tax or payments.

**Done by the lead on 2 Dec in App Store Connect:** version renamed 2.0.0 with build 202612020053; name «یه بیت: فال حافظ و شعر فارسی» and subtitle; eleven localizations (see [app-store.md](app-store.md)); the 2.0 screenshots (6.3" and 6.9"); category Games (Word, Trivia) + Books; the age rating (13+); the full privacy label; the App Review notes. Only the recording and the submit are left.

**The road to submitting 2.0 (updated 2 Dec):**
- **Lead** (drafts only, nothing sent to Apple):
  - ~~the listing text~~: rewritten on 2 Dec in [app-store.md](app-store.md). The App Store has no Persian localization, so the Persian page goes into English (U.S.), English (U.K.), Canada, Australia and six more localizations, with three keyword sets;
  - screenshots at 6.9" (the app is iPhone only, so that one set is enough): ten real screens with Persian lines, made on 2 Dec in `design/store/iphone-6.9/` (`design/canvas/shoot_store.py`);
  - the full App Privacy table, now with Contacts, plus the matching `PrivacyInfo.xcprivacy`;
  - the age-rating answers;
  - the App Review notes;
  - the script for the screen recording;
  - all of it filled into App Store Connect as a draft.
- **Owner:**
  1. Test build 202612020053 (§2).
  2. ~~Send the Ganjoor email~~ (sent 2 Dec). Forward the reply to the lead when it comes.
  3. Read and correct the store text and the screenshots.
  4. Record the screen recording on the phone from the lead's script.
  5. Say «submit». Then the lead presses Submit for Review.
- **Category:** the lead suggests Games (Word) first and Books second; it is set that way unless the owner says otherwise.

State now:
- TestFlight: build **2.0.0 (202612020053)** (main `15036a3`, 2 Dec) is the latest; earlier: 202612011915 (usage stats), 202612011344.
- **Version 1.0.0 was rejected** (21 Nov, guideline 2.1 "Information Needed"). Apple asked, in the App Review Notes, for: a screen recording on a real device from launch through the main flow, including sign-in, **account deletion**, user content with **report and block**; the app's purpose and audience; how to reach the main features (and login details if needed); the external services used; regional differences; and proof of rights to third-party material. 2.0 replaces 1.0: the same in-flight version is renamed 2.0.0, the 2.0 build attached, and the Notes rewritten.
- The listing in App Store Connect (name «yebeyt · یه بیت», subtitle «شعر فارسی، به زبون امروز», promo text, description, keywords) is still 1.0's. **The 2.0 text (Persian, for search: «فال حافظ», «دیوان حافظ», «مشاعره») and the App Review notes are in [app-store.md](app-store.md); please read and correct it.** The lead types it in with the build.
- The screenshots in App Store Connect are of 1.0. The 2.0 set is in `design/store/iphone-6.9/`; the lead uploads it with the text.
- The icon shown is 1.0's crescent. It goes away with the first 2.0 build (the 2.0 icon is the two sticker cards).
- Category: Books / Reference now. The lead suggests **Games (Word, Trivia) + Books** for 2.0; set it when the 2.0 listing is written, if the owner agrees.
- Age rating (13+) was answered for a reader. 2.0 adds messages between people and user-written content, so the questionnaire must be answered again.
- App Privacy is published (name, email, user id, other user content, product interaction; on 2 Dec the lead added **Analytics** to Product Interaction). Still to add before submitting (lead, §5): Other Diagnostic Data for feedback, the marketing purpose on Email Address for the news opt-in, and whether messages and game scores need their own rows.
- Fine as is: free, available in 174 countries (not China mainland, so its compliance banners don't apply), privacy URL `/en/privacy`, support URL `/en/support`, marketing URL `/en`, App Review contact, release set to automatic after approval.
- TestFlight: internal group «K&S Team» exists. Test Information (beta description, feedback email, privacy URL, review contact) is empty; needed only for external testers.

For you:
- **The screen recording for App Review:** on your phone, once 2.0 is on TestFlight: launch, browse, a game, sign in with Apple, a friend request, a message, report and block, delete the account. The lead writes the script when the build is ready.
- **Permission from Ganjoor (for Apple's point 6): received on 2 Dec 2026** (reply from ganjoor@ganjoor.net: the poems, meanings and summaries are free to use, and each recitation must name its reciter; the apps now show «با صدای …» wherever a recitation plays). Attach the reply to the App Review notes. The letter that was sent:

  > **Subject:** Permission to use Ganjoor's poems, meanings and recitations in Yebeyt
  >
  > Dear Mr Mohammadi,
  >
  > I'm Keyvan Mahmoudi, the maker of Yebeyt («یه بیت», yebeyt.com), a free iOS and web app for reading and playing with Persian poetry. It has no ads, and we don't sell any data. We take the poems, meanings and summaries from the public ganjoor-data repository, and play recitations from Ganjoor's public API. Ganjoor is credited with a link as the source, both in the app and on the website.
  >
  > Apple asks for proof that we are allowed to use this content before it publishes the app. Could you kindly reply to this email to confirm that Yebeyt may use Ganjoor's poem texts, meanings, summaries and recitations, with credit to Ganjoor? If you have any conditions on how the credit is shown or how the content is used, we will gladly follow them.
  >
  > Thank you for the years of work you have put into Persian poetry.
  >
  > Kind regards,
  > Keyvan Mahmoudi
  > hello@yebeyt.com
- **Optional: have Ganjoor introduce Yebeyt.** Ganjoor offers to introduce apps on https://blog.ganjoor.net/category/apps if we send a short write-up with pictures. It may take more than 15 days, so send it when the app is on the store (or earlier, to have it ready).
- A second account for the reviewer: the lead builds the «یه بیت» demo friend (owner OK, 24 Nov).

## 5. App Store Connect: the privacy label (published; the lead finishes it before submitting)

This table covers only feedback (and the usage stats in the Product Interaction row). Accounts, the divan sync, friends, messages and game scores also send data, and those rows are still missing. The lead will finish the full table before the first upload; fill in the label then, all at once.

The app has a privacy manifest (`apps/ios/Yebeyt/PrivacyInfo.xcprivacy`): no tracking, UserDefaults (reason CA92.1, the app's own settings), and the data that feedback sends and the usage stats. In App Store Connect → the app → App Privacy → Data Types, tick (for the lead to review; Apple's names):

| Data type (Apple's group) | What it is here | Linked to the user | Tracking | Purpose |
|---|---|---|---|---|
| Diagnostics → Other Diagnostic Data | The «اطلاعات فنی» of a bug report (screen, couplet, reader mode, recitation position, text settings, network type, account state, recent error codes), plus app version, phone model and system version on every report | Yes (the report carries the user when signed in; a guest's report carries nobody) | No | App Functionality |
| Usage Data → Product Interaction | (1) The last ≤20 screen names visited, sent only with a bug report (names only, never text). (2) **Usage stats (1 Dec):** which screens are opened and a fixed list of events (onboarding done, sign-in, fal, a game finished with its kind, a link shared, a message sent, a couplet kept), by name only, with the app and system version, phone or tablet, language and a random number the phone makes every day (never tied to the account, never an IP, IDFA or IDFV); sent to our server, which stores nothing and passes it to our own Umami; can be switched off in the app («آمار استفاده») | Yes (the label asks once per type, and (1) is linked; the stats themselves are not tied to anyone) | No | App Functionality **and Analytics** |
| User Content → Other User Content | The text of a report, its screenshot (the person may draw on or cover parts of it) and the optional screen recording | Yes (same) | No | App Functionality |
| Contact Info → Email Address | The verified email Apple or Google gives at sign-in, kept on the account (Apple's private relay address too) to run the account, to make Apple and Google with one email a single account, and to write to the person about the account | Yes | No | App Functionality |
| Contact Info → Email Address (the same row) | The same email, used for news and offers **only** when the person switches on «خبرهای یه بیت رو برام ایمیل کن» (off by default; `users.news_opt_in_at`) | Yes | No | Developer's Advertising or Marketing |
| Contact Info → Name | The display name, which is shown on the person's page, in lists and on invite and challenge links (optional) | Yes | No | App Functionality |
| Identifiers → User ID | The username and the account's id, shown on the person's page and on invite and challenge links, and used for follows, friends and scores | Yes | No | App Functionality |
| User Content → Other User Content (the same row) | What a public page shows to other people: the likes and reposts, the solved daily puzzles and the badges, and who the person follows (the follows are never shown to others) | Yes | No | App Functionality |

For the usage stats, the existing **Product Interaction** row has the purpose **Analytics** next to App Functionality (done 2 Dec; Linked Yes, Tracking No). No new data type. `PrivacyInfo.xcprivacy` already has the same change (the entry was not duplicated).

Notes:
- **Public profiles (slice 5, 30 Nov):** a person's page can be seen by every signed-in person unless they chose «خصوصی» (the choice is made in onboarding, with «عمومی» preselected; accounts that existed before stay private). So **Name, User ID and Other User Content are visible to other users** (answer «Yes, linked to the user», purpose App Functionality; none is used for tracking). The «Other User Content» row above covers feedback and, now, the activity a public page shows. The taste picked in onboarding (poets and moods) is stored only to suggest people and is never shown to others; it needs no extra row beyond what is already ticked (Other User Content, linked, App Functionality). The manifest still does not list these account entries (see the last note).
- **Finding friends from contacts (slice 6, 30 Nov):** the phone reads the email addresses and given names of the contacts (after our explanation and the system's question; `NSContactsUsageDescription` is in `project.yml`), hashes each address with SHA-256 on the phone and sends only the hashes to `POST /v1/people/contacts`. The server compares them in memory with the hashes of the verified emails it already keeps, answers the accounts it found and **stores and logs nothing of the request** (a test inspects every table after a call). The names and addresses of the contacts who are not here yet stay on the phone, in memory, for the screen. Under Apple's definition, data is «collected» only when it is sent off the device and kept for longer than it takes to answer the request in real time; this is not, so the label gets **no new data type** (not «Contacts», not «Contact Info → Email Address» for the contacts' emails; the row for the account's own email above is unchanged), and `PrivacyInfo.xcprivacy` is unchanged (no tracking, no new collected type, no new required-reason API: contacts are a permission, not a required-reason API). For the App Review notes: the contacts are used only to show the person which of their contacts have an account (that is a feature of the app, shown only after our own explanation), nothing is emailed or texted to them, and an account can switch it off with «با ایمیلم پیدام کنن». The privacy policy has the paragraph in both languages.
- The email rows were added on 27 Nov (the owner chose to keep the email). `PrivacyInfo.xcprivacy` does not list account data (name, user id, email) yet; the lead adds them with the rest of the account entries (see the last note), so this slice did not touch the file.
- Reports also keep nothing about the connection: no IP address, location or device id (the server logs only method, route, status and time).
- The manifest can only say «linked», not «linked when signed in», so it says linked. In the label, answer «Yes, linked to the user» as above.
- Questions for the lead's review: should the report text be filed under **Customer Support** and screenshots/recordings under **Photos or Videos** instead of Other User Content? Sign-in and sync already send a name, a username and a user id, the divan and game scores: the manifest and the label need those entries too when the accounts slices are reviewed for the App Store (this slice added only the feedback ones).
- The privacy policy on the new website already has this clause: «اگه بازخورد بفرستی، متن، عکس صفحه و (اگه بخوای) فیلم صفحه‌ات رو می‌گیریم. اگه باگ گزارش کنی، اطلاعات فنی گوشی (نسخه‌ی اپ، مدل و نسخه‌ی سیستم، صفحه‌ای که بودی، چند صفحه‌ی قبلش، کدهای خطاهای اخیر) هم همراهشه. اگه وارد حساب شده باشی، گزارش به نام کاربریت ثبت می‌شه؛ اگه نه، بی‌نام. چیزی که جای دیگه تایپ کردی، پیام‌هات، شماره‌ات، آی‌پی یا مکانت هیچ‌وقت همراهش نمی‌ره.»

## Done

- 2 Dec:
  - App Privacy: **Analytics** added to the Product Interaction row and published (lead, in App Store Connect).
  - Owner: the Ganjoor email is sent; stats.yebeyt.com checked, the three websites count.
  - The App Store text is rewritten for 2.0 and for search ([app-store.md](app-store.md)).
  - Account linking is live on the server, app.yebeyt.com and the iPhone build 202612020053: the apps ask Apple for the email, and «حساب‌های وصل» links, lists and unlinks sign-ins.
  - Usage stats are live (main `34f912b`, 1 Dec): app.yebeyt.com and the iPhone app (from build 202612011915) count in Umami; the server passes the iPhone's counts on with no IP.

- 1 Dec:
  - Owner: Umami password changed and yebeyt.com added (the lead set `NEXT_PUBLIC_UMAMI_WEBSITE_ID` on `web`; counting is on); the sitemap is submitted in Search Console, Bing imported it from Google; the poet introductions are reviewed on the sheet; the old Google Cloud project `beyt-515410` is shut down.
  - The design changes of 28 Nov are live on the server, app.yebeyt.com and yebeyt.com (main `f24fdfa`); server migrations 0015–0017 are applied.
  - The public website is live, with poet introductions and the sitemap at `/sitemap-index.xml`.
  - yebeyt.com is verified in Google Search Console.
  - `stats.yebeyt.com` (Umami) has its DNS records and a valid certificate.
  - The public TCP proxies on Umami's Postgres and Valkey are removed.
  - TestFlight build 202612011344 is uploaded.
- 27 Nov: Apple email sources registered for Sign in with Apple's relay: `yebeyt.com` (domain) and `hello@yebeyt.com`, both passing SPF.

- 27 Nov: Apple Services ID `com.yebeyt.web` and the Google web client `461381422799-lhn3…` made; set on the webapp and in the server's `APPLE_BUNDLE_IDS` and `GOOGLE_CLIENT_IDS`.

- 26 Nov: Cloudflare records for app.yebeyt.com; Railway's certificate is valid.

- 24 Nov: `yebeyt.com` and `www.yebeyt.com` point at the new website on Railway (certificates valid); the old Pages site is detached.
- 24 Nov: `api.yebeyt.com` points at the new server (CNAME `1kdy3n7t.up.railway.app`, certificate valid).
- 24 Nov: new Google Cloud project **yebeyt** (account accounts@ksco.nl), consent screen published, iOS client `461381422799-sfbege1fi9tirookg2rp7utukvdtathq.apps.googleusercontent.com` in the app and in the server's `GOOGLE_CLIENT_IDS`.
- 24 Nov: App ID `com.yebeyt.app` (description yebeyt) with Associated Domains, Push Notifications and Sign in with Apple. The Sign in with Apple key `ZBLL8ASYCU` is valid.
- 24 Nov: App Clip ID `com.yebeyt.app.Clip` registered (Associated Domains). App Store Apple ID `6837700208` (the lead turns it on in the website's store buttons when 2.0 is live; until then the id has no store page). The old Pages project is deleted.
- 24 Nov: App Store Connect Privacy Policy URL https://yebeyt.com/en/privacy and Support URL https://yebeyt.com/en/support; Google consent screen links (/en, /en/privacy, /en/terms) and the App Store id on the Google iOS client.
- 24 Nov: first 2.0 TestFlight build 2.0.0 (202611241416) in the «K&S Team» group; Google sign-in and divan sync tested on a phone.
- 24 Nov: push key «yebeyt push» (`K95YXBLYY5`) in Railway as `APNS_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID`.
- Answered 24 Nov: badges (the four), delete-account copy, the three invite texts, divan topics, feedback in Postgres, feedback read through the admin API until the dashboard, score caps are enough for now, the friend-requests copy; the English home adds "(poetry duels)" after mosha'ere.
- Answered earlier: levels, avatar parts, settings as a plain list, feedback stays anonymous after account deletion, league tiers, push notifications, another person's page in a plain layout, friend requests instead of mutual follows. The privacy policy has the lines about reported messages and feedback.
