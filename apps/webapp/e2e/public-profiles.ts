import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import type { FakeAccount } from "./account";
import { openSignedIn } from "./friends";

/** Opens the home signed in as `account` with onboarding at the page choice (`sessionStorage.beytOnboarding = "visibility"`, set once so that later pages do not start it again). */
export async function openAtVisibilityStep(page: Page, account: FakeAccount = { username: "niloofar", visibility: "private" }) {
  await openSignedIn(page, "/me/licenses", account);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("onbStarted")) return;
    sessionStorage.setItem("onbStarted", "1");
    sessionStorage.setItem("beytOnboarding", "visibility");
  });
  await page.goto("/");
  await expect(page.getByTestId("onboarding")).toHaveAttribute("data-step", "visibility");
}

/** Calls of `method` to the door's `path` that the page makes from now on, with their JSON bodies. */
export function watchRequests(page: Page, method: string, path: string): unknown[] {
  const bodies: unknown[] = [];
  page.on("request", (request) => request.method() === method && new URL(request.url()).pathname === path && bodies.push(request.postDataJSON() ?? null));
  return bodies;
}

/** What the server says of the account's privacy settings now. */
export const privacyNow = (page: Page) => page.evaluate(async () => (await (await fetch("/api/v1/me/privacy")).json()) as Record<string, unknown>);
