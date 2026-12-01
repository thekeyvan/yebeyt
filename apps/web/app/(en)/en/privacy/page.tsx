import { DocPage } from "../../../../components/DocPage";
import { docMetadata } from "../../../../lib/site";

export const metadata = docMetadata("en", "privacy", "Privacy Policy", "What yebeyt stores, where and why.");

/** An HTML comment in the page's source (a JSX comment would not reach the HTML). */
const DraftNote = () => <div hidden dangerouslySetInnerHTML={{ __html: "<!-- draft for the owner's review -->" }} />;

export default function Privacy() {
  return (
    <>
      <DraftNote />
      <DocPage lang="en" doc="privacy">
        <h1>Privacy Policy</h1>
        <p className="muted">Last updated: 1 December 2026</p>
        <p>yebeyt is for reading poetry and playing with couplets, not for collecting data. This page explains what we store, where and why.</p>

        <h2>Without an account</h2>
        <p>
          The app works fully without an account. Everything you keep (your divan, where you stopped reading, points and streak, settings) stays on your phone and is never sent to our server. Only four things can reach us from your phone: the poets' pictures (a download), feedback you choose to send, if you play a challenge from a link your result with the name you type, and the anonymous usage counts described below, which you can turn off.
        </p>

        <h2>With an account (Sign in with Apple or Google)</h2>
        <p>An account is needed only for what has a server behind it: points and leagues, friends, messages, syncing your divan. If you sign in, we store this on our server:</p>
        <ul>
          <li>The identifier Apple or Google gives us for your account. The app shows you the name Apple or Google gives it as a suggestion, but only the display name you keep is stored on our server. For Sign in with Apple we also keep an encrypted token so we can revoke the sign-in when you delete your account.</li>
          <li><b>Your email:</b> we keep the email address Apple or Google gives us, to run your account, so that signing in with Apple and with Google using the same email stays one account, and to write to you about your account. News and offers reach you only if you switch on «Email me yebeyt news» (خبرهای یه بیت رو برام ایمیل کن) in settings, and every such email has a way to stop them. With Apple&apos;s «Hide My Email» we only get Apple&apos;s relay address. Your email is deleted when you delete your account.</li>
          <li>The Apple and Google sign-ins you link to one account are kept together (the identifier and email of each). When you unlink one, it is removed from our server, and for Apple the sign-in is revoked.</li>
          <li>Your username, the display name you kept (optional) and the face you built. These three are public: anyone with your invite link (yebeyt.com/i/…) can see them, and they are shown as the maker on the page of a challenge or game link you create.</li>
          <li>Sign-in tokens (only a one-way hash of them), which are replaced regularly.</li>
        </ul>

        <h2>What is stored with an account</h2>
        <ul>
          <li><b>Divan:</b> which couplets you kept and when, so they are on all your devices.</li>
          <li><b>Points and leagues:</b> points, your best result in each game, your streak of days, the result of the daily puzzle and your place in the weekly league. You are on the «everyone» list only if you allow it.</li>
          <li><b>Friends and friend requests:</b> your friends, the requests you sent and the ones you received (rejecting a request just deletes it), and who you blocked.</li>
          <li><b>Likes and reposts:</b> couplets you liked or reposted. Who sees them depends on the setting «Couplets I liked and reposted» in the privacy settings: everyone, only your friends, or only you (your friends until you choose).</li>
          <li><b>Follows:</b> who you follow. Only those accounts show up in your «What&apos;s new» (تازه‌ها). If someone who is not your friend makes their page private, you no longer follow them.</li>
          <li><b>Your taste:</b> the poets and moods you picked when you started. We keep them only to suggest people with a taste close to yours, and they are never shown to anyone.</li>
          <li><b>Messages and shared divans:</b> the text of messages, couplets you sent (with the note you wrote), game invitations, and the couplets of a shared divan with a friend. They are stored on the server so they can be delivered, and they are deleted with your account. You can also delete a message of yours on its own.</li>
          <li><b>Games with friends and challenges:</b> مشاعره and the live duel with their moves, and the challenges you make with the results of the people who played them. A challenge and its results are deleted after 30 days.</li>
          <li><b>Privacy settings:</b> whether your page is public or private, who sees your likes, your daily result and your divan (everyone, your friends or only you), whether you show as online, who may message you or invite you to a game.</li>
        </ul>
        <p>We use this only to make the app work and to write to you. Nothing is sold.</p>

        <h2>Public pages and following</h2>
        <p>Every account has a «page»: your display name, username and face, the couplets you liked or reposted, your daily puzzle and the badges you earned. Your divan is separate from your page.</p>
        <ul>
          <li><b>A public page:</b> anyone who is signed in sees your page and can follow you without your approval. What you set to «everyone» in the privacy settings (likes and reposts, the result of the daily puzzle) is seen by anyone and shows up in the «What&apos;s new» of the people who follow you. Your divan is shown only to your friends (or whoever you choose).</li>
          <li><b>A private page:</b> only your friends see your page. Everyone else sees only your name, username and face with a lock, and can send a friend request; nobody can follow you. When you make your page private, the people who followed you and are not your friends stop following you.</li>
          <li><b>Following:</b> it is one-way and only for seeing what one person shows publicly. No list or count of followers or followed people is shown anywhere.</li>
          <li><b>Messages and games:</b> a public page does not open messages or game invitations to strangers; those have their own settings.</li>
        </ul>

        <h2>How to make your page private</h2>
        <p>
          In the app: Me → Settings → Privacy → «My page» → Private. There you also choose, separately for likes, the daily puzzle and your divan, whether «everyone», «my friends» or «only me» sees it. Change them whenever you like.
        </p>
        <p>
          A new account chooses whether its page is public or private right after picking a username. «Public» is already selected and is our suggestion, but the step cannot be skipped: everyone sees the choice and taps «Next». If it stays public, likes, reposts and the daily result are shown to everyone and the divan only to friends.
        </p>
        <p>
          Accounts made before this stayed private, and nothing they did earlier became public. The app tells them just once that they can make their page public.
        </p>

        <h2>Finding friends from your contacts</h2>
        <p>
          If you tap “From contacts” in the app and the phone allows it, the app reads only the email addresses and first names in your contacts (no phone numbers, photos or anything else). The names stay on the phone and are used only to show you the contacts who have not joined yet. Each address is hashed on the phone itself (SHA-256, a one-way fingerprint) and only these hashes reach our server; the addresses and names never leave the phone. The server compares the hashes with the hashes of the emails of accounts and answers only with the accounts it found. What was sent is not stored and not logged, and the app does not keep your contacts anywhere. Nobody in your contacts is emailed: “Invite” only opens the phone’s share sheet, and you choose where it goes. Apple’s relay addresses (Hide My Email) are never matched.
        </p>
        <p>
          You are found this way too unless you switch it off: Me → Settings → Privacy → “با ایمیلم پیدام کنن” (“Let people find me by email”). With it off, nobody who has your email in their contacts sees you. On iOS you can close the contacts access in the phone’s settings at any time.
        </p>

        <h2>Reporting people and messages</h2>
        <p>
          You can block or report anyone. If you report a message, we keep a copy of that message (its kind, text, couplet and note) with the report so we can review it, even if the sender later deletes the message or their account. A report stays after the account of the reporter or the reported person is deleted, but it is no longer linked to that account. Nothing about your connection, such as your IP address, is stored with a report.
        </p>

        <h2>Feedback and bug reports</h2>
        <p>
          If you send feedback, we receive its text, a screenshot and, if you choose, a screen recording. If you report a bug, technical information about the phone comes with it (app version, phone model and system version, the screen you were on, a few screens before it, and recent error codes). If you are signed in, the report is filed under your username; if not, it is anonymous. Text you typed elsewhere, your messages, your phone number, your IP address or your location are never sent with it.
        </p>
        <p>Only we read feedback. If you later delete your account, the text of your feedback stays, but anonymous.</p>

        <h2>What passes through other services</h2>
        <ul>
          <li><b>Ganjoor:</b> the text of poems that are not bundled comes from Ganjoor&apos;s public repository on GitHub (raw.githubusercontent.com), the list of recitations from api.ganjoor.net, and the audio files themselves from i.ganjoor.net. These requests carry no account information, but those services, like any website, see the IP address and browser of whoever asks.</li>
          <li><b>Poets' pictures</b> come from our own server and carry no account information.</li>
          <li><b>Apple and Google:</b> only when you choose to sign in with them.</li>
        </ul>

        <h2>Ads and tracking</h2>
        <p>There are no ads, and we do not track people or analyse their behaviour, in the app or on this website. The only thing we do is an anonymous count: visits to this website and use of the app and web app (described below). This website sets no cookies.</p>

        <h2>Site visit counts</h2>
        <p>
          To know which pages get read, we count visits to yebeyt.com: no cookies, no stored IP addresses and no personal data. The counting is done by Umami, which is installed on our own server, so nobody else sees the numbers. Only this is counted: which page was viewed, which site you came from (the site&apos;s name only), your browser, operating system, device type, screen size and language, and whether the App Store button or «Send the card» was pressed, a link to the web app&apos;s games was pressed, or a fal was opened. If «Do Not Track» is on in your browser, nothing is counted.
        </p>

        <h2>Usage counts in the app and web app</h2>
        <p>The iPhone app and the web app (app.yebeyt.com) count use the same way, to know which parts get used. Only this is counted:</p>
        <ul>
          <li>Which screens were opened, never what was on them: only the screen&apos;s name (for example «games» or «divan»), or a poem&apos;s address while you read it. No text, username, search or code goes with it.</li>
          <li>These events, by name only and with no content: finishing the first-run introduction, signing in, opening a fal (alone or with a friend), finishing a game (and which game it was), sharing a challenge or invite link, sending a message, and keeping a couplet in your divan.</li>
          <li>The app and system version, whether it is a phone or a tablet (on the web app: or a computer), and the language.</li>
          <li>A random number the device makes anew every day so that each device is counted once a day. It is not tied to your account, and tomorrow it is a different number.</li>
        </ul>
        <p>
          These first reach our own server, which stores none of it and neither stores your IP address nor passes it on, and from there go to our own Umami. You can turn it off: Me → Settings → Privacy → «Usage stats» (in the app and in the web app). The setting stays on that device and needs no account. What we said about tracking is still true: this count is not linked with any other company&apos;s data, does not follow people across apps and sites, and is shared with nobody.
        </p>

        <h2>IP addresses and logs</h2>
        <p>For every request our server logs only the method, the route, the status and the time; no IP address, no username, no content. An IP address is never stored with a report or with feedback. Our host (Railway) itself sees the visitor&apos;s IP address and browser in its own request logs for a short time, as part of running the network.</p>

        <h2>Links and the clipboard</h2>
        <p>
          When you press the install button on the page of a link (a challenge, an invite or a game), the address of that link is copied to the clipboard of your own phone. The first time the app opens, it checks whether your clipboard holds a yebeyt.com link and, if so, offers to open that challenge or invite. This check happens on your phone; nothing from your clipboard reaches us, except opening that same link.
        </p>

        <h2>Where it is kept</h2>
        <p>The yebeyt server and database, and this website, are hosted on Railway, in a data centre in Europe.</p>

        <h2>Deleting your account</h2>
        <p>
          In the app: Me → Settings → Delete account. This revokes your Sign in with Apple and deletes from our server: your account, divan, points and league places, friendships and friend requests, likes and reposts, blocks, your challenges and your results on other people's challenges, shared divans, and every chat you were in with all its messages (the other person loses that chat too). A game waiting for a second player is deleted, and a game in progress ends with your opponent as the winner. Finished games stay for your opponent, but the couplets you played are no longer linked to you. What stays: reports you filed or that name you, and your feedback; neither is linked to your account any more.
        </p>
        <p>
          If you cannot delete it from the app, email <a href="mailto:hello@yebeyt.com">hello@yebeyt.com</a> with your username.
        </p>

        <h2>Children</h2>
        <p>yebeyt is suitable for all ages, but we do not knowingly collect personal data from children under 13. Creating an account is optional.</p>

        <h2>Changes</h2>
        <p>If this text changes, the date at the top of the page is updated.</p>

        <h2>Contact</h2>
        <p><a href="mailto:hello@yebeyt.com">hello@yebeyt.com</a></p>
      </DocPage>
    </>
  );
}
