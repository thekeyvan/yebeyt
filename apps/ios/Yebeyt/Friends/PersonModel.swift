import Foundation
import Observation

/// Another person's page: their profile, the friendship with them, following, what they show (likes and reposts, daily
/// puzzles, badges), blocking and reporting.
@MainActor @Observable
final class PersonModel {
    enum Phase: Equatable {
        case loading, loaded, notFound
        case failed(String)
    }

    /// Why someone is reported: the three the server knows.
    enum Reason: CaseIterable, Sendable {
        case spam, abuse, other

        var title: String {
            switch self {
            case .spam: "اسپم"
            case .abuse: "بی‌احترامی"
            case .other: "یه چیز دیگه"
            }
        }

        var wire: ReportRequest.Reason {
            switch self {
            case .spam: .spam
            case .abuse: .abuse
            case .other: .other
            }
        }
    }

    /// The tabs of a page that can be seen.
    enum Tab: Hashable, Sendable { case reactions, daily, badges }

    /// One kind of what they show, a page at a time. `hidden`: they don't show it to me (403).
    struct Activity: Equatable {
        enum Phase: Equatable { case idle, loaded, hidden, failed }

        var items: [ActivityItem] = []
        var phase = Phase.idle
        var nextCursor: String?
    }

    let username: String
    private(set) var profile: PublicProfile?
    private(set) var reactions = Activity()
    private(set) var daily = Activity()
    private(set) var isFollowBusy = false
    private(set) var phase = Phase.loading
    /// The failure was the connection or the server (`APIError.isOffline`), so the screen says «اینترنت نیست»; any other refusal keeps its line.
    private(set) var failedOffline = false
    private(set) var isBusy = false
    /// A short message for the person (a failed request, «گزارشت رسید»).
    var toast: String?
    @ObservationIgnored private let session: Session
    /// Told what changed, so the requests row and the badge follow.
    @ObservationIgnored private weak var center: MessagesCenter?

    init(username: String, session: Session, center: MessagesCenter? = nil) {
        self.username = username
        self.session = session
        self.center = center
    }

    var name: String { profile?.short.name ?? username }

    var friendship: Friendship { profile?.friendship ?? .none }

    /// «پیام بده» shows when the server says I may write to them.
    var canMessage: Bool { profile?.canMessage == true }

    /// The poets of the couplets they liked or reposted, the most often first (two at most): the board's «حافظ و مولانا».
    var favouritePoetSlugs: [String] {
        var counts: [String: Int] = [:]
        var order: [String] = []
        for key in reactions.items.compactMap(\.key) {
            guard let slug = key.split(separator: "/").first.map(String.init) else { continue }
            if counts[slug] == nil { order.append(slug) }
            counts[slug, default: 0] += 1
        }
        return Array(order.enumerated().sorted { counts[$0.element]! != counts[$1.element]! ? counts[$0.element]! > counts[$1.element]! : $0.offset < $1.offset }.prefix(2).map(\.element))
    }

    /// The server takes 500 code points (not graphemes or UTF-16 units) of the note.
    static let noteLimit = 500

    static func clipped(_ note: String) -> String {
        String(String.UnicodeScalarView(note.unicodeScalars.prefix(noteLimit)))
    }

    func load() async {
        let api = session.api
        let username = username
        do {
            let before = profile?.friendship
            profile = try await session.authorized { try await api.profile(username: username, token: $0) }
            phase = .loaded
            // Becoming friends (or ending it) may open what they show only to friends, or close it: ask again.
            if let before, before != profile?.friendship { askHiddenActivityAgain() }
        } catch let error as APIError where error.code == .notFound {
            phase = .notFound
        } catch {
            if profile == nil {
                failedOffline = (error as? APIError)?.isOffline ?? false
                phase = .failed(FeedbackLog.shared.shown(error as? APIError ?? .badResponse))
            }
        }
    }

    /// «دنبال کن» / «دنبالش می‌کنی»: shows at once and goes back, with a toast, when the server refuses. A page that turned private
    /// meanwhile is read again (it becomes the lock card).
    func setFollowing(_ on: Bool) async {
        guard var current = profile, current.following != on, !isFollowBusy else { return }
        isFollowBusy = true
        defer { isFollowBusy = false }
        current.following = on
        profile = current
        let api = session.api
        let username = username
        do {
            try await session.authorized { try await api.setFollowing(on, username: username, token: $0) }
        } catch {
            let error = error as? APIError ?? .badResponse
            profile?.following = !on
            toast = FollowCopy.toast(for: error)
            if error.code == .pageIsPrivate || error.code == .notFound { await load() }
        }
    }

    /// The first page of one kind of activity (the tab opened); does nothing when it is there or they don't show it.
    func loadActivity(_ kind: ActivityKind) async {
        guard activity(kind).phase == .idle || activity(kind).phase == .failed else { return }
        await fetch(kind, cursor: nil)
    }

    /// The next page, when the list was scrolled to its end.
    func loadMore(_ kind: ActivityKind) async {
        guard let cursor = activity(kind).nextCursor else { return }
        await fetch(kind, cursor: cursor)
    }

    private func askHiddenActivityAgain() {
        if reactions.phase == .hidden { reactions = Activity() }
        if daily.phase == .hidden { daily = Activity() }
    }

    func activity(_ kind: ActivityKind) -> Activity { kind == .reactions ? reactions : daily }

    private func fetch(_ kind: ActivityKind, cursor: String?) async {
        let api = session.api
        let username = username
        var result = activity(kind)
        do {
            let page = try await session.authorized { try await api.activity(username: username, kind: kind, cursor: cursor, token: $0) }
            let known = Set(result.items.map(\.id))
            result.items += page.items.filter { !known.contains($0.id) }
            result.nextCursor = page.nextCursor
            result.phase = .loaded
        } catch let error as APIError where error.code == .pageIsPrivate {
            result = Activity(phase: .hidden)
        } catch {
            if cursor == nil { result.phase = .failed }
        }
        if kind == .reactions { reactions = result } else { daily = result }
    }

    /// Does `action` to the friendship: the page shows the new state at once and goes back, with a toast, when the
    /// server refuses. An action that doesn't fit the state does nothing.
    func perform(_ action: FriendAction) async {
        guard var current = profile, current.friendship == action.requires, !isBusy else { return }
        isBusy = true
        defer { isBusy = false }
        current.friendship = action.result
        profile = current
        let api = session.api
        let username = username
        do {
            let state = try await session.authorized { try await api.friendAction(action, username: username, token: $0) }
            profile?.friendship = state
            center?.friendshipChanged(username, action: action, state: state)
            askHiddenActivityAgain()
            await load()  // the friends count, the league and «پیام بده» follow the friendship
        } catch {
            profile?.friendship = action.requires
            toast = FriendCopy.toast(for: error as? APIError ?? .badResponse)
        }
    }

    /// «بلاک کن». Returns whether it went through (the page then closes).
    func block() async -> Bool {
        let api = session.api
        let username = username
        do {
            try await session.authorized { try await api.block(username, token: $0) }
            center?.blocked(username)
            return true
        } catch {
            toast = FeedbackLog.shared.shown(error as? APIError ?? .badResponse)
            return false
        }
    }

    /// Sends the report. Returns whether it went through (the sheet then closes and the toast thanks).
    func report(_ reason: Reason, note: String) async -> Bool {
        let api = session.api
        let text = note.trimmingCharacters(in: .whitespacesAndNewlines)
        let request = ReportRequest(username: username, reason: reason.wire, note: text.isEmpty ? nil : Self.clipped(text))
        do {
            try await session.authorized { try await api.report(request, token: $0) }
            toast = "گزارشت رسید"
            return true
        } catch {
            toast = FeedbackLog.shared.shown(error as? APIError ?? .badResponse)
            return false
        }
    }
}
