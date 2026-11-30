import Foundation
import Observation

/// «شاید بخوای دنبالشون کنی»: up to ten public people to follow (`GET /v1/people/suggestions`), on the people screen and in
/// the feed when nothing else is there yet. A follow shows at once and goes back when the server refuses.
@MainActor @Observable
final class SuggestionsModel {
    struct Entry: Identifiable, Equatable {
        var person: PersonSuggestion
        var following = false

        var id: String { person.username }
    }

    private(set) var entries: [Entry] = []
    private(set) var pending: Set<String> = []
    /// The suggestions have come at least once.
    private(set) var loaded = false
    @ObservationIgnored private let session: Session

    init(session: Session) {
        self.session = session
    }

    /// Reads the suggestions again. A failure keeps what is shown; the people already followed here stay marked.
    func load() async {
        guard session.isSignedIn else { return }
        let api = session.api
        guard let found = try? await session.authorized({ try await api.suggestions(token: $0) }) else { return }
        let followed = Set(entries.filter(\.following).map(\.id))
        entries = found.map { Entry(person: $0, following: followed.contains($0.username)) }
        loaded = true
    }

    /// Follows or stops following `username`. Returns the line to show when it failed.
    func setFollowing(_ on: Bool, username: String) async -> String? {
        guard !pending.contains(username), let index = entries.firstIndex(where: { $0.id == username }), entries[index].following != on else { return nil }
        pending.insert(username)
        entries[index].following = on
        defer { pending.remove(username) }
        let api = session.api
        do {
            try await session.authorized { try await api.setFollowing(on, username: username, token: $0) }
            return nil
        } catch {
            let error = error as? APIError ?? .badResponse
            if let now = entries.firstIndex(where: { $0.id == username }) {
                if error.code == .notFound { entries.remove(at: now) } else { entries[now].following = !on }
            }
            return FollowCopy.toast(for: error)
        }
    }
}
