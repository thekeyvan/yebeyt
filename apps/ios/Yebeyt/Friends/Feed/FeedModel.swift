import Foundation
import Observation

/// The home «تازه‌ها» feed (friends, the people followed, and on a quiet day suggested people), newest first, a page at a
/// time, with the counts of the couplets on each page.
@MainActor @Observable
final class FeedModel {
    struct Entry: Identifiable, Equatable {
        var id: String
        var item: FeedItem
    }

    private(set) var entries: [Entry] = []
    /// Everyone's likes and reposts of the couplets shown, by key.
    private(set) var counts: [String: ReactionCounts] = [:]
    /// The first page has come at least once.
    private(set) var loaded = false
    /// The last try to read a page failed: with nothing shown, the card says «نرسید», not «اینجا جای دوستاته».
    private(set) var failed = false
    /// The people to follow, shown while nothing here comes from friends or follows.
    let suggestions: SuggestionsModel
    @ObservationIgnored private let session: Session
    @ObservationIgnored private var nextCursor: String?
    @ObservationIgnored private var isLoading = false

    init(session: Session) {
        self.session = session
        suggestions = SuggestionsModel(session: session)
    }

    /// Nothing comes from friends or the people followed (suggested items don't count): the feed says so and offers people.
    func followsNobody(hiding blocked: BlockedPeople) -> Bool {
        loaded && !blocked.visible(entries).contains { !$0.item.suggested }
    }

    var hasMore: Bool { nextCursor != nil }

    /// The first page again (the screen opened, the app came back).
    func refresh() async {
        guard session.isSignedIn else {
            entries = []
            nextCursor = nil
            return
        }
        guard let page = await fetch(cursor: nil) else {
            failed = true
            return
        }
        failed = false
        loaded = true
        entries = page.items.map(Self.entry)
        nextCursor = page.nextCursor
        await loadCounts(for: page.items)
        if !page.items.contains(where: { !$0.suggested }) { await suggestions.load() }
    }

    /// The next page. When everything on it is hidden (the people on it were blocked), the page after it is asked for too, so
    /// the list does not stop short of rows that are not on screen.
    func loadMore(hiding blocked: BlockedPeople) async {
        while let cursor = nextCursor, let page = await fetch(cursor: cursor) {
            let known = Set(entries.map(\.id))
            let added = page.items.map(Self.entry).filter { !known.contains($0.id) }
            entries += added
            nextCursor = page.nextCursor
            await loadCounts(for: page.items)
            if !blocked.visible(added).isEmpty { return }
        }
    }

    /// The counts of the couplets of a page, in one call (the server takes 50 keys; a page has 30 items).
    private func loadCounts(for items: [FeedItem]) async {
        var keys: [String] = []
        for key in items.compactMap(\.key) where !keys.contains(key) { keys.append(key) }
        let api = session.api
        for start in stride(from: 0, to: keys.count, by: 50) {
            let batch = Array(keys[start..<min(start + 50, keys.count)])
            if let found = try? await session.authorized({ try await api.reactionCounts(keys: batch, token: $0) }) {
                counts.merge(found) { _, new in new }
            }
        }
    }

    private static func entry(_ item: FeedItem) -> Entry {
        Entry(id: "\(item.type.rawValue)|\(item.user.username)|\(item.key ?? item.date ?? "")|\(item.at)", item: item)
    }

    /// What a count shows when my own like or repost may have changed since the server counted: the server's count
    /// without mine, plus mine as it is now.
    static func shown(_ count: Int, serverMine: Bool, localMine: Bool) -> Int {
        max(0, count - (serverMine ? 1 : 0) + (localMine ? 1 : 0))
    }

    /// One page; nil when it failed (a failed refresh keeps what is shown) or one is already coming.
    private func fetch(cursor: String?) async -> Feed? {
        guard !isLoading else { return nil }
        isLoading = true
        defer { isLoading = false }
        let api = session.api
        return try? await session.authorized { try await api.feed(cursor: cursor, token: $0) }
    }
}
