import Foundation
import Observation

/// The invite block of a game that waits (مشاعره and رودررو): three of my friends who can play and were not invited when the
/// game was made, each with «دعوت», and whoever «بیشتر» finds. Inviting sends the game's card to their chat.
@MainActor @Observable
final class GameInviteModel {
    /// What a person's row says: «دعوت», the wait, or «دعوت شد».
    enum State: Equatable, Sendable { case idle, sending, invited }

    private let gameID: String
    private let games: FriendGames
    private let session: Session
    private var friends: [PersonShort] = []
    private var extras: [PersonShort] = []
    private var sending: Set<String> = []

    init(gameID: String, games: FriendGames, session: Session) {
        self.gameID = gameID
        self.games = games
        self.session = session
    }

    /// My friends who can play («یه بیت» can't) and are not invited yet, three, then whoever was found.
    var people: [PersonShort] { friends + extras }

    func load() async {
        guard let page = try? await session.authorized({ try await self.session.api.friends(cursor: nil, token: $0) }) else { return }  // the block is only the link then
        let invited = games.invitedByGame[gameID] ?? []
        friends = page.playable.filter { !invited.contains($0.username) }.prefix(LobbyModel.shownFriends).map { $0 }
    }

    func state(_ username: String) -> State {
        if games.invitedByGame[gameID]?.contains(username) == true { return .invited }
        return sending.contains(username) ? .sending : .idle
    }

    /// Sends the card. Returns the line to show when it did not go (they take invitations from friends only, or nobody was reached).
    func invite(_ username: String) async -> String? {
        guard state(username) == .idle else { return nil }
        sending.insert(username)
        defer { sending.remove(username) }
        do {
            let result = try await games.invite(gameID, usernames: [username])
            return result.skipped.first { $0.username == username && $0.reason != "already_invited" }.map { PlayCopy.skipped($0) ?? PlayCopy.inviteNotSent }
        } catch let error as APIError {
            return PlayCopy.gameError(error)
        } catch {
            return nil
        }
    }

    /// A person found with «بیشتر»: put after the three, and invited at once.
    func add(_ person: FoundPerson) async -> String? {
        if !people.contains(where: { $0.username == person.username }) { extras.append(person.short) }
        return await invite(person.username)
    }
}
