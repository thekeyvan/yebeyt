"use client";

import { useState } from "react";
import { conflictCopy, type LinkedAccounts } from "../../lib/account/linking";
import { useStore } from "../../lib/library/browser";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";

/** The sheet for a sign-in that already belongs to another account (409 `identity_in_use`): whose it is (only «another account» when the server gave no username) and the way out. Over every screen, with the account sheets. */
export function LinkConflictSheet({ linking }: { linking: LinkedAccounts }) {
  const conflict = useStore(linking)?.conflict;
  // The words stay while the sheet goes down.
  const [shown, setShown] = useState(conflict);
  if (conflict && conflict !== shown) setShown(conflict);
  const copy = shown && conflictCopy(shown.provider, shown.username);
  return (
    <Sheet open={conflict !== undefined} onOpenChange={(open) => !open && linking.dismissConflict()} title={copy?.title ?? ""} description={copy?.message}>
      <div className="flex w-full pt-2">
        <Button variant="ghost" className="flex-1" data-testid="link-conflict-ok" onClick={() => linking.dismissConflict()}>
          باشه
        </Button>
      </div>
    </Sheet>
  );
}
