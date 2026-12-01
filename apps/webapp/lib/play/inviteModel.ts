import type { Api } from "../account/api";
import type { FoundPerson, PersonShort } from "../friends/models";
import { Store } from "../reader/store";
import { playCopy } from "./copy";
import type { FriendGames } from "./friendGames";
import { shownFriends } from "./lobbyModel";

type InviteApi = Pick<Api, "friends">;
type InviteGames = Pick<FriendGames, "invite" | "invitedTo">;

/** What a person's row says: «دعوت», the wait, or «دعوت شد». */
export type InviteState = "idle" | "sending" | "invited";

/**
 * The invite block of a game that waits (مشاعره and رودررو): three of my friends who can play and were not invited when the game was made, each with «دعوت», and whoever
 * «بیشتر» finds. Inviting sends the game's card to their chat. The state is a counter that grows with every change (Play/GameInviteModel.swift).
 */
export class GameInviteModel extends Store<number> {
  private friends: PersonShort[] = [];
  private extras: PersonShort[] = [];
  private readonly sending = new Set<string>();

  constructor(
    private readonly gameId: string,
    private readonly games: InviteGames,
    private readonly api: InviteApi,
  ) {
    super(0);
  }

  /** My friends who can play («یه بیت» can't) and are not invited yet, three, then whoever was found. */
  get people(): PersonShort[] {
    return [...this.friends, ...this.extras];
  }

  async load(): Promise<void> {
    try {
      const page = await this.api.friends();
      const invited = this.games.invitedTo(this.gameId);
      this.friends = page.items.filter((friend) => friend.canPlay !== false && !invited.has(friend.username)).slice(0, shownFriends);
    } catch {
      this.friends = []; // the block is only the link then
    }
    this.changed();
  }

  state(username: string): InviteState {
    return this.games.invitedTo(this.gameId).has(username) ? "invited" : this.sending.has(username) ? "sending" : "idle";
  }

  /** Sends the card. Returns the line to show when it did not go (they take invitations from friends only, or nobody was reached). */
  async invite(username: string): Promise<string | undefined> {
    if (this.state(username) !== "idle") return undefined;
    this.sending.add(username);
    this.changed();
    try {
      const { skipped } = await this.games.invite(this.gameId, [username]);
      const skip = skipped.find((one) => one.username === username && one.reason !== "already_invited"); // «already_invited» counts as invited
      return skip && (playCopy.skipped(skip) ?? "دعوت نرسید");
    } catch (error) {
      return playCopy.gameError(error);
    } finally {
      this.sending.delete(username);
      this.changed();
    }
  }

  /** A person found with «بیشتر»: put after the three, and invited at once. */
  async add(person: Pick<FoundPerson, "username" | "displayName" | "avatar">): Promise<string | undefined> {
    if (!this.people.some((one) => one.username === person.username)) {
      this.extras = [...this.extras, { username: person.username, displayName: person.displayName, avatar: person.avatar }];
      this.changed();
    }
    return this.invite(person.username);
  }

  private changed(): void {
    this.set(this.snapshot() + 1);
  }
}
