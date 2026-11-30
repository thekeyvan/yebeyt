import Foundation
import Observation

/// The friends `FalFriend` offers: the ones who can play («یه بیت» can't), found by what is typed, one of them chosen.
@MainActor @Observable
final class FalFriendModel {
    enum Phase: Equatable {
        case loading, loaded
        case failed(String)
    }

    private(set) var people: [PersonShort] = []
    private(set) var phase = Phase.loading
    /// The failure was the connection or the server, so the screen says «اینترنت نیست».
    private(set) var failedOffline = false
    var query = ""
    private(set) var selected: String?
    @ObservationIgnored private let session: Session
    @ObservationIgnored private var nextCursor: String?
    @ObservationIgnored private var isLoadingMore = false

    init(session: Session) {
        self.session = session
    }

    /// The friends whose name or username holds what was typed (all of them when nothing is typed).
    var visible: [PersonShort] {
        guard !TextNormalizer.normalize(query).isEmpty else { return people }
        return people.filter { TextNormalizer.contains($0.name, query: query) || TextNormalizer.contains($0.username, query: query) }
    }

    /// The friend «دعوت کن» goes to, nil until one is chosen.
    var chosen: PersonShort? { people.first { $0.username == selected } }

    var hasMore: Bool { nextCursor != nil }

    func load() async {
        phase = .loading
        people = []
        nextCursor = nil
        await fetch(cursor: nil)
    }

    func loadMore() async {
        guard let cursor = nextCursor, !isLoadingMore else { return }
        isLoadingMore = true
        defer { isLoadingMore = false }
        await fetch(cursor: cursor)
    }

    /// A tap on a row chooses the friend; a second tap lets go.
    func toggle(_ username: String) {
        selected = selected == username ? nil : username
    }

    private func fetch(cursor: String?) async {
        do {
            let api = session.api
            let page = try await session.authorized { try await api.friends(cursor: cursor, token: $0) }
            people += page.playable.filter { new in !people.contains { $0.username == new.username } }
            nextCursor = page.nextCursor
            phase = .loaded
        } catch {
            guard cursor == nil else { return }  // a later page that did not come is asked for again at the end of the list
            failedOffline = (error as? APIError)?.isOffline ?? false
            phase = .failed(FeedbackLog.shared.shown(error as? APIError ?? .badResponse))
        }
    }
}
