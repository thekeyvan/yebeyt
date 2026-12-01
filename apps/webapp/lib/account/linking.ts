import { ApiError, messageOf, type Api, type Identity } from "./api";
import { SignInCanceled } from "./credentials";
import type { ProviderSignIn } from "./accountModel";
import type { Session } from "./session";
import { handle } from "../persian";
import { newsCopy } from "../me/newsChoice";
import { Store } from "../reader/store";

export type { Identity };
type Provider = "apple" | "google";

const names: Record<Provider, string> = { apple: "اپل", google: "گوگل" };

/** «حساب‌های وصل» in the settings: always the Apple row and the Google row; `email` is undefined for a provider that is not linked (or gave no email). */
export type IdentityRow = { provider: Provider; name: string; linked: boolean; email?: string; canUnlink: boolean };

/** The two rows: the email (or «مخفی (اپل)» for Apple's relay address), and «جدا کن» only when both are linked. */
export function identityRows(items: readonly Identity[]): IdentityRow[] {
  return (["apple", "google"] as const).map((provider) => {
    const found = items.find((item) => item.provider === provider);
    const email = found ? (found.relay ? newsCopy.hiddenEmail : (found.email ?? undefined)) : undefined;
    return { provider, name: names[provider], linked: found !== undefined, ...(email === undefined ? {} : { email }), canUnlink: found !== undefined && items.length === 2 };
  });
}

/** The account a sign-in belongs to: `username` is null when it has none, or when the server would not merge it (it holds scores or friends): then only «another account» is said. */
export type Conflict = { provider: Provider; username: string | null };

/** The sheet for a sign-in that already belongs to another account: what it is, and the way out. */
export function conflictCopy(provider: Provider, username: string | null): { title: string; message: string } {
  return {
    title: username === null ? `این ورود با ${names[provider]} مال یه حساب دیگه‌ست` : `این ورود با ${names[provider]} مال حساب ${handle(username)} هست`,
    message: "برای وصل کردنش، اول با همون حساب وارد شو و از تنظیمات پاکش کن؛ بعد از اینجا دوباره وصلش کن.",
  };
}

export const linkingCopy = {
  section: "حساب‌های وصل",
  link: "وصل کن",
  unlink: "جدا کن",
  notLinked: "وصل نیست",
  unlinkTitle: (provider: Provider) => `${names[provider]} از حسابت جدا بشه؟`,
  unlinkMessage: "بعدش با این یکی نمی‌تونی وارد بشی؛ با اون یکی می‌تونی.",
  linked: "وصل شد",
  switched: (username: string | null) => (username ? `با حساب ${handle(username)} وارد شدی` : "با حساب قبلیت وارد شدی"),
  last: "حساب باید حداقل یه روش ورود داشته باشه.",
  taken: (provider: Provider) => `یه حساب ${names[provider]} دیگه از قبل به این حساب وصله. اول اون رو جدا کن.`,
};

export type LinkOutcome = { kind: "linked"; switched: boolean } | { kind: "conflict" } | { kind: "canceled" } | { kind: "failed"; message: string };

type State = { items: Identity[]; status: "loading" | "ready" | "failed"; busy: boolean; conflict?: Conflict };

/** The sign-in methods of the account (the phone's linked accounts section): loading them, linking one through `/auth/link`, unlinking one. */
export class LinkedAccounts extends Store<State> {
  constructor(
    private readonly session: Session,
    private readonly api: Pick<Api, "identities" | "unlinkIdentity">,
    /** Told when a link switched the session to another account: what this browser kept for the old one passes to the new one. */
    private readonly onSwitched: (from: string, to: string) => void = () => {},
  ) {
    super({ items: [], status: "loading", busy: false });
  }

  async load(): Promise<void> {
    try {
      this.update({ items: await this.api.identities(), status: "ready" });
    } catch {
      this.update({ status: "failed" });
    }
  }

  /**
   * What a provider's sheet gave (or failed to give), linked to my account. A `switched` answer has already made the session the other account's; a 409 for another
   * account's sign-in opens the sheet through `conflict`.
   */
  async link(attempt: Promise<ProviderSignIn>): Promise<LinkOutcome> {
    if (this.snapshot().busy) return { kind: "canceled" };
    this.update({ busy: true });
    try {
      const { credential } = await attempt;
      const { provider, ...fields } = credential;
      try {
        const before = this.session.user?.id;
        const { user, switched } = await this.session.link(provider, fields);
        if (switched && before && before !== user.id) this.onSwitched(before, user.id);
        await this.load();
        return { kind: "linked", switched };
      } catch (error) {
        if (error instanceof ApiError && error.status === 409 && error.code === "identity_in_use") {
          this.update({ conflict: { provider, username: error.username ?? null } });
          return { kind: "conflict" };
        }
        if (error instanceof ApiError && error.status === 409 && error.code === "provider_taken") return { kind: "failed", message: linkingCopy.taken(provider) };
        throw error;
      }
    } catch (error) {
      return error instanceof SignInCanceled ? { kind: "canceled" } : { kind: "failed", message: messageOf(error) };
    } finally {
      this.update({ busy: false });
    }
  }

  dismissConflict(): void {
    this.update({ conflict: undefined });
  }

  /** Takes `provider` off the account. Answers the line to show when it did not happen, undefined when it did. */
  async unlink(provider: Provider): Promise<string | undefined> {
    if (this.snapshot().items.length < 2) return linkingCopy.last;
    try {
      await this.api.unlinkIdentity(provider);
    } catch (error) {
      return messageOf(error);
    }
    await this.load();
    const user = this.session.user;
    if (user) this.session.update({ ...user, providers: user.providers.filter((one) => one !== provider) });
    return undefined;
  }

  private update(change: Partial<State>): void {
    this.set({ ...this.snapshot(), ...change });
  }
}
