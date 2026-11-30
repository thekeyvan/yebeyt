#if DEBUG
import Foundation

/// `-beytEmpty <BoardName>` (a board of design/canvas/project/Empty*.dc.html) forces the condition of that empty screen
/// on the screen it belongs to, with the fake backends: the launch arguments it implies (`-beytRoute`, `-beytTab`,
/// `-beytSignedIn`) are added unless given, so every launcher reads them as if they were typed. The rest is read where
/// the condition lives: the fake server answers an empty feed or is unreachable (`DebugBackend`), the poetry store's
/// network is down or never answers (`poetrySession`), and a search field starts with its text (`AppModel`).
enum EmptyBoard: String, CaseIterable {
    case homeFriends = "EmptyHomeFriends"
    case searchStart = "EmptySearchStart"
    case searchNone = "EmptySearchNone"
    case libraryNone = "EmptyLibraryNone"
    case sectionNone = "EmptySectionNone"
    case notFound = "EmptyNotFound"
    case poemOffline = "EmptyPoemOffline"
    case readerLoading = "EmptyReaderLoading"
    case offline = "EmptyOffline"
    case dailyDone = "EmptyDailyDone"
    case dailyMissing = "EmptyDailyMissing"
    case gameFailed = "EmptyGameFailed"
    case boardNoPoints = "EmptyBoardNoPoints"
    case boardNoFriends = "EmptyBoardNoFriends"
    case boardNewWeek = "EmptyBoardNewWeek"
    case badges = "EmptyBadges"
    case lobbyNoFriends = "EmptyLobbyNoFriends"
    case gamesFriends = "EmptyGamesFriends"
    case challengeGone = "EmptyChallengeGone"
    case peopleNone = "EmptyPeopleNone"
    case requests = "EmptyRequests"
    case friends = "EmptyFriends"
    case inbox = "EmptyInbox"
    case inboxGuest = "EmptyInboxGuest"
    case chatNew = "EmptyChatNew"
    case sharedDivan = "EmptySharedDivan"
    case pickerSheet = "EmptyPickerSheet"
    case divan = "EmptyDivan"
    case divanNone = "EmptyDivanNone"
    case divanOffline = "EmptyDivanOffline"
    case profileGuest = "EmptyProfileGuest"
    case inviteNoName = "EmptyInviteNoName"

    /// The text the board's search field holds.
    static let searchText = "سمرقندو بخارا"
    /// The name nobody has, for «پیدا کردن دوست».
    static let missingUsername = "nilou_r"
    /// The word the divan has no couplet with.
    static let divanText = "ماه"
    /// Couplets kept in poems that are not on the phone (the offline divan).
    static let missingKept = ["/saadi/divan/ghazal/sh12#0", "/saadi/divan/ghazal/sh13#0", "/molana/masnavi/daftar1/sh1#0"]
    /// A poem the phone does not have (its book is not bundled), so it has to come from the network.
    static let missingPoem = "/saadi/divan/ghazal/sh12"

    /// The launch arguments the board stands for.
    private var implied: [String: String] {
        switch self {
        case .homeFriends: ["beytTab": "home", "beytSignedIn": "1"]
        case .searchStart: ["beytRoute": "search:"]
        case .searchNone: ["beytRoute": "search:\(Self.searchText)"]
        case .libraryNone: ["beytRoute": "library"]
        case .sectionNone: ["beytRoute": "section:/hafez/ghazal"]
        case .notFound: ["beytRoute": "book:/nope"]
        case .poemOffline, .readerLoading: ["beytRoute": "poem:\(Self.missingPoem)"]
        case .offline: ["beytRoute": "inbox", "beytSignedIn": "1"]
        case .dailyDone: ["beytRoute": "daily", "beytSignedIn": "1", "beytFresh": "1"]
        case .dailyMissing: ["beytRoute": "daily", "beytDailyMissing": "1"]
        case .gameFailed: ["beytRoute": "listen"]
        case .boardNoPoints: ["beytRoute": "leaderboard", "beytSignedIn": "1", "beytBoard": "league"]
        case .boardNoFriends: ["beytRoute": "leaderboard", "beytSignedIn": "1", "beytBoard": "friends"]
        case .boardNewWeek: ["beytRoute": "leaderboard", "beytSignedIn": "1", "beytBoard": "global"]
        case .badges: ["beytRoute": "badges", "beytFresh": "1"]
        case .lobbyNoFriends: ["beytRoute": "lobby", "beytSignedIn": "1"]
        case .gamesFriends: ["beytTab": "games", "beytSignedIn": "1"]
        case .challengeGone: ["beytRoute": "challenge:7KQ2", "beytSignedIn": "1"]
        case .peopleNone: ["beytRoute": "people:\(Self.missingUsername)", "beytSignedIn": "1"]
        case .requests: ["beytRoute": "requests", "beytSignedIn": "1"]
        case .friends: ["beytRoute": "friends", "beytSignedIn": "1"]
        case .inbox: ["beytRoute": "inbox", "beytSignedIn": "1"]
        case .inboxGuest: ["beytTab": "messages", "beytFresh": "1"]
        case .chatNew, .pickerSheet: ["beytRoute": "chat:sara.ghazal", "beytSignedIn": "1", "beytFresh": "1"]
        case .sharedDivan: ["beytRoute": "shared:sara.ghazal", "beytSignedIn": "1"]
        case .divan: ["beytRoute": "divan", "beytFresh": "1"]
        case .divanNone: ["beytRoute": "divan", "beytSeedDivan": "1"]
        case .divanOffline: ["beytRoute": "divan", "beytSeedDivan": "1"]
        case .profileGuest: ["beytTab": "me", "beytFresh": "1"]
        case .inviteNoName: ["beytRoute": "invite", "beytSignedIn": "1"]
        }
    }

    /// What the library's search field starts with.
    var libraryStart: String { self == .libraryNone ? "شاملو" : "" }
    /// What a section's search field starts with.
    var sectionStart: String { self == .sectionNone ? "کوسه" : "" }

    /// What the divan's search field starts with.
    var divanStart: String { self == .divanNone ? Self.divanText : "" }
    /// The signed-in person made up for the board has not chosen a username.
    var withoutUsername: Bool { self == .inviteNoName }

    /// The fake server cannot be reached.
    var serverOffline: Bool { self == .offline }

    /// The new week's board shows only for someone who is on the global list: the phone's privacy settings say so before the app starts.
    @MainActor func seedPrivacy(in defaults: UserDefaults = .standard) {
        guard self == .boardNewWeek else { return }
        var settings = PrivacySettings()
        settings.inGlobalLeaderboard = true
        defaults.set(try? JSONEncoder().encode(settings), forKey: PrivacyStore.defaultsKey)
    }

    /// A feed with nothing from friends or follows, and one item of a stranger added to fill it up (tagged «پیشنهاد»).
    private static var suggestedFeed: String {
        let kian = #"{"username":"kian_k","displayName":"کیان","avatar":null}"#
        let at = ServerTime.string(from: .now.addingTimeInterval(-3600))
        return #"{"items":[{"type":"repost","user":\#(kian),"key":"/hafez/ghazal/sh3#0","at":"\#(at)","suggested":true}],"nextCursor":null}"#
    }

    /// What the fake server answers instead of its usual answer, nil to answer as usual.
    func answer(method: String = "GET", path: String) -> (Int, String)? {
        let week = #""week":"2026-W47""#
        let parts = path.split(separator: "/").map(String.init)
        if method == "GET", parts.count >= 4, parts[1] == "conversations", parts[3] == "messages", self == .chatNew || self == .pickerSheet {
            return (200, #"{"items":[],"nextBefore":null,"otherReadMessageId":null}"#)
        }
        if method == "GET", parts.count == 4, parts[1] == "shared-divans", parts[3] == "items", self == .sharedDivan {
            return (200, #"{"items":[],"nextCursor":null,"counts":{"total":0,"mine":0,"theirs":0}}"#)
        }
        switch (self, path) {
        case (.peopleNone, "/v1/users/search"): return (200, #"{"items":[]}"#)
        case (.requests, "/v1/me/friend-requests"): return (200, #"{"items":[],"nextCursor":null}"#)
        case (.friends, "/v1/me/friends"): return (200, #"{"items":[],"nextCursor":null}"#)
        case (.inbox, "/v1/conversations") where method == "GET": return (200, #"{"items":[],"nextCursor":null}"#)
        case (.homeFriends, "/v1/feed"): return (200, Self.suggestedFeed)
        case (.boardNoPoints, "/v1/leaderboard/league"):
            return (200, #"{\#(week),"tier":0,"endsAt":"2026-12-05T20:30:00.000Z","rows":[],"promoteCount":5,"demoteCount":5}"#)
        case (.boardNoFriends, "/v1/leaderboard/friends"):
            return (200, #"{\#(week),"rows":[{"rank":1,"username":"niloofar","displayName":null,"avatar":null,"points":0,"isMe":true,"hidden":false}]}"#)
        case (.boardNewWeek, "/v1/leaderboard/global"): return (200, #"{\#(week),"rows":[],"me":null,"nextCursor":null}"#)
        case (.lobbyNoFriends, "/v1/me/friends"): return (200, #"{"items":[],"nextCursor":null}"#)
        case (.gamesFriends, "/v1/me/games"): return (200, #"{"items":[]}"#)
        case (.challengeGone, "/v1/challenges/7KQ2"): return (404, #"{"error":"not_found"}"#)
        default: return nil
        }
    }

    /// The network of the poetry store: down for a poem that is not on the phone or a recitation, or never answering.
    var poetrySession: URLSession? {
        guard self == .poemOffline || self == .readerLoading || self == .gameFailed || self == .divanOffline else { return nil }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [self == .readerLoading ? NeverAnswers.self : NoNetwork.self]
        return URLSession(configuration: configuration)
    }

    /// The puzzle of today solved on the second try, and the seven days before it (an eight-day streak), as the board shows.
    @MainActor func seed(stats: GameStats, deck: GameDeck) {
        guard self == .dailyDone, let puzzle = DailyPuzzle.pick(day: stats.today, from: deck) else { return }
        let wrong = String(puzzle.letters.dropFirst()) + "ز"
        for back in 1...7 {
            stats.record(DailyRecord(tries: [String(puzzle.letters)], outcome: .solved, points: Scoring.daily(solvedOnTry: 1, hints: 0)), on: TehranDay(number: stats.today.number - back))
        }
        stats.record(DailyRecord(tries: [wrong, String(puzzle.letters)], outcome: .solved, points: Scoring.daily(solvedOnTry: 2, hints: 0)), on: stats.today)
    }

    /// The couplets kept in poems that are not on the phone, on top of the sample divan (the phone cannot get them: `poetrySession`).
    @MainActor func seed(marks: ReaderMarks) {
        guard self == .divanOffline else { return }
        let now = Date.now
        marks.apply(Self.missingKept.enumerated().map { offset, key in
            DivanItem(key: key, keptAt: DivanTime.milliseconds(of: now.addingTimeInterval(-Double(offset + 1) * 3600)), removedAt: nil)
        })
    }

    init?(_ values: [String: Any]) {
        guard let name = values["beytEmpty"] as? String, let board = EmptyBoard(rawValue: name) else { return nil }
        self = board
    }

    /// The launch arguments of the process with those a `-beytEmpty` board implies: the one place every launcher reads them from.
    static var launchArguments: [String: Any] { merged(UserDefaults.standard.dictionaryRepresentation()) }

    /// `values` with the arguments of its `-beytEmpty` board added, those given staying as they are.
    static func merged(_ values: [String: Any]) -> [String: Any] {
        var values = values
        if let board = EmptyBoard(values) {
            for (key, value) in board.implied where values[key] == nil { values[key] = value }
        }
        return values
    }

    private final class NoNetwork: URLProtocol {
        override class func canInit(with request: URLRequest) -> Bool { true }
        override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
        override func startLoading() { client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet)) }
        override func stopLoading() {}
    }

    private final class NeverAnswers: URLProtocol {
        override class func canInit(with request: URLRequest) -> Bool { true }
        override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
        override func startLoading() {}
        override func stopLoading() {}
    }
}
#endif
