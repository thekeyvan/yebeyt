import Foundation

/// The shapes of friends, the leaderboard, the feed, scores and reactions in `packages/api/openapi.json`.

/// `PersonShort`: someone as a row shows them. `canPlay` comes with the friends list and search; it is false only for the
/// demo friend «یه بیت», and a server that doesn't say counts as yes.
struct PersonShort: Codable, Equatable, Sendable {
    var username: String
    var displayName: String?
    var avatar: AvatarParts?
    var canPlay = true

    init(username: String, displayName: String?, avatar: AvatarParts?, canPlay: Bool = true) {
        self.username = username
        self.displayName = displayName
        self.avatar = avatar
        self.canPlay = canPlay
    }

    init(from decoder: any Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        username = try values.decode(String.self, forKey: .username)
        displayName = try values.decodeIfPresent(String.self, forKey: .displayName)
        avatar = try values.decodeIfPresent(AvatarParts.self, forKey: .avatar)
        canPlay = try values.decodeIfPresent(Bool.self, forKey: .canPlay) ?? true
    }

    /// What a row calls them: the name, else the username.
    var name: String { displayName ?? username }
}

/// `FoundPerson` (search): someone with where I stand with them. `isFriend` of the contract is `friendship == .friends`.
struct FoundPerson: Codable, Equatable, Sendable {
    var username: String
    var displayName: String?
    var avatar: AvatarParts?
    var friendship: Friendship
    var canPlay = true

    private enum CodingKeys: String, CodingKey { case username, displayName, avatar, friendship, canPlay }

    init(username: String, displayName: String?, avatar: AvatarParts?, friendship: Friendship, canPlay: Bool = true) {
        self.username = username
        self.displayName = displayName
        self.avatar = avatar
        self.friendship = friendship
        self.canPlay = canPlay
    }

    init(from decoder: any Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        username = try values.decode(String.self, forKey: .username)
        displayName = try values.decodeIfPresent(String.self, forKey: .displayName)
        avatar = try values.decodeIfPresent(AvatarParts.self, forKey: .avatar)
        friendship = try values.decode(Friendship.self, forKey: .friendship)
        canPlay = try values.decodeIfPresent(Bool.self, forKey: .canPlay) ?? true
    }

    var short: PersonShort { PersonShort(username: username, displayName: displayName, avatar: avatar, canPlay: canPlay) }
    var isFriend: Bool { friendship == .friends }
}

/// `UserSearch`.
struct UserSearch: Codable, Sendable {
    var items: [FoundPerson]
}

/// `FriendsPage`, `nextCursor` is nil on the last page.
struct PeoplePage: Codable, Sendable {
    var items: [PersonShort]
    var nextCursor: String?

    /// The friends a game can be sent to: not «یه بیت».
    var playable: [PersonShort] { items.filter(\.canPlay) }
}

/// An item of `FriendRequestsPage`: who asked (or was asked), and when.
struct FriendRequest: Codable, Equatable, Identifiable, Sendable {
    var username: String
    var displayName: String?
    var avatar: AvatarParts?
    var createdAt: String

    var id: String { username }
    var short: PersonShort { PersonShort(username: username, displayName: displayName, avatar: avatar) }
}

/// `FriendRequestsPage`.
struct FriendRequestsPage: Codable, Sendable {
    var items: [FriendRequest]
    var nextCursor: String?
}

/// `Unread`: the unread messages and the friend requests waiting for my answer.
struct Unread: Codable, Equatable, Sendable {
    var total: Int
    var friendRequests: Int
}

/// `Visibility` of the contract: whether a page is open to anyone signed in or only to friends.
enum ProfileVisibility: String, Codable, Sendable {
    case `public`, `private`
}

/// `PublicProfile`. `isFriend` of the contract is `friendship == .friends`. A server that doesn't send the page fields
/// (visibility, follows, activity, badges) is read as one that shows a friend's page and nobody else's.
struct PublicProfile: Codable, Equatable, Sendable {
    struct League: Codable, Equatable, Sendable { var tier: Int }

    var username: String
    var displayName: String?
    var avatar: AvatarParts?
    var friendsCount: Int
    var friendship: Friendship
    /// I may write to them now.
    var canMessage: Bool
    var league: League?
    var weekPoints: Int?
    var visibility: ProfileVisibility
    /// I follow them.
    var following: Bool
    var canFollow: Bool
    /// I may open their page: it is public, or we are friends, or it is mine. Else the page is the lock card.
    var canSeeActivity: Bool
    /// The ids of the badges they earned that the server can tell.
    var badges: [String]

    private enum CodingKeys: String, CodingKey {
        case username, displayName, avatar, friendsCount, friendship, canMessage, league, weekPoints, visibility, following, canFollow, canSeeActivity, badges
    }

    init(
        username: String, displayName: String? = nil, avatar: AvatarParts? = nil, friendsCount: Int = 0, friendship: Friendship = .none, canMessage: Bool = false,
        league: League? = nil, weekPoints: Int? = nil, visibility: ProfileVisibility = .public, following: Bool = false, canFollow: Bool = false,
        canSeeActivity: Bool = true, badges: [String] = []
    ) {
        self.username = username
        self.displayName = displayName
        self.avatar = avatar
        self.friendsCount = friendsCount
        self.friendship = friendship
        self.canMessage = canMessage
        self.league = league
        self.weekPoints = weekPoints
        self.visibility = visibility
        self.following = following
        self.canFollow = canFollow
        self.canSeeActivity = canSeeActivity
        self.badges = badges
    }

    init(from decoder: any Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        username = try values.decode(String.self, forKey: .username)
        displayName = try values.decodeIfPresent(String.self, forKey: .displayName)
        avatar = try values.decodeIfPresent(AvatarParts.self, forKey: .avatar)
        friendsCount = try values.decode(Int.self, forKey: .friendsCount)
        friendship = try values.decode(Friendship.self, forKey: .friendship)
        canMessage = try values.decode(Bool.self, forKey: .canMessage)
        league = try values.decodeIfPresent(League.self, forKey: .league)
        weekPoints = try values.decodeIfPresent(Int.self, forKey: .weekPoints)
        visibility = try values.decodeIfPresent(ProfileVisibility.self, forKey: .visibility) ?? .private
        following = try values.decodeIfPresent(Bool.self, forKey: .following) ?? false
        canFollow = try values.decodeIfPresent(Bool.self, forKey: .canFollow) ?? false
        canSeeActivity = try values.decodeIfPresent(Bool.self, forKey: .canSeeActivity) ?? (friendship == .friends)
        badges = try values.decodeIfPresent([String].self, forKey: .badges) ?? []
    }

    var short: PersonShort { PersonShort(username: username, displayName: displayName, avatar: avatar) }
    var isFriend: Bool { friendship == .friends }
}

/// `PersonSuggestion`: someone to follow, and why: a favourite poet in common (`taste`), the same league group
/// (`league`), or a friend of a friend (`friends`).
struct PersonSuggestion: Codable, Equatable, Identifiable, Sendable {
    enum Why: String, Codable, Sendable { case taste, league, friends }

    var username: String
    var displayName: String?
    var avatar: AvatarParts?
    var why: Why

    var id: String { username }
    var short: PersonShort { PersonShort(username: username, displayName: displayName, avatar: avatar) }
}

/// `PersonSuggestions`.
struct PersonSuggestions: Codable, Sendable {
    var items: [PersonSuggestion]
}

/// An item of `Activity`: a like or repost of a couplet, or a daily puzzle solved.
struct ActivityItem: Codable, Equatable, Identifiable, Sendable {
    var type: FeedItem.Kind
    var key: String?
    var date: String?
    var tries: Int?
    var at: String

    var id: String { "\(type.rawValue)|\(key ?? date ?? "")|\(at)" }
}

/// `Activity`, `nextCursor` is nil on the last page.
struct ActivityPage: Codable, Sendable {
    var items: [ActivityItem]
    var nextCursor: String?
}

/// Which activity of a page the list asks for (`kind` of `GET /v1/users/{username}/activity`).
enum ActivityKind: String, Sendable {
    case reactions, daily
}

/// `LeaderboardRow`. A `hidden` row is a stranger who keeps off the global list: no name, no face.
struct LeaderboardRow: Codable, Equatable, Identifiable, Sendable {
    var rank: Int
    var username: String?
    var displayName: String?
    var avatar: AvatarParts?
    var points: Int
    var isMe: Bool
    var hidden: Bool

    var id: Int { rank }
}

/// `LeagueStandings`.
struct LeagueStandings: Codable, Equatable, Sendable {
    var week: String
    var tier: Int
    var endsAt: String
    var rows: [LeaderboardRow]
    var promoteCount: Int
    var demoteCount: Int
}

/// `FriendsStandings`.
struct FriendsStandings: Codable, Equatable, Sendable {
    var week: String
    var rows: [LeaderboardRow]
}

/// `GlobalStandings`; `me` is my own rank, also when I am not on the list.
struct GlobalStandings: Codable, Equatable, Sendable {
    var week: String
    var rows: [LeaderboardRow]
    var me: LeaderboardRow?
    var nextCursor: String?
}

/// `FeedItem`.
struct FeedItem: Codable, Equatable, Sendable {
    enum Kind: String, Codable, Sendable { case like, repost, daily }

    var type: Kind
    var user: PersonShort
    /// The couplet, for a like or a repost.
    var key: String?
    /// The Tehran day, for a daily result.
    var date: String?
    var tries: Int?
    var at: String
    /// Someone I don't follow, added to fill up a quiet feed (tagged «پیشنهاد»).
    var suggested = false

    init(type: Kind, user: PersonShort, key: String? = nil, date: String? = nil, tries: Int? = nil, at: String, suggested: Bool = false) {
        self.type = type
        self.user = user
        self.key = key
        self.date = date
        self.tries = tries
        self.at = at
        self.suggested = suggested
    }

    init(from decoder: any Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        type = try values.decode(Kind.self, forKey: .type)
        user = try values.decode(PersonShort.self, forKey: .user)
        key = try values.decodeIfPresent(String.self, forKey: .key)
        date = try values.decodeIfPresent(String.self, forKey: .date)
        tries = try values.decodeIfPresent(Int.self, forKey: .tries)
        at = try values.decode(String.self, forKey: .at)
        suggested = try values.decodeIfPresent(Bool.self, forKey: .suggested) ?? false
    }
}

/// `Feed`.
struct Feed: Codable, Sendable {
    var items: [FeedItem]
    var nextCursor: String?
}

/// `Stats`: my points, streak and league.
struct RemoteStats: Codable, Equatable, Sendable {
    struct League: Codable, Equatable, Sendable { var tier: Int }

    var totalPoints: Int
    var weekPoints: Int
    var streakDays: Int
    var league: League
}

/// `DailyFriends`: how my friends did in a day's puzzle.
struct DailyFriends: Codable, Equatable, Sendable {
    var solvedCount: Int
}

enum ReactionKind: String, Codable, CaseIterable, Sendable {
    case like, repost
}

/// `ReactionCounts`: everyone's likes and reposts of a couplet, and whether I made mine.
struct ReactionCounts: Codable, Equatable, Sendable {
    var likes: Int
    var reposts: Int
    var likedByMe: Bool
    var repostedByMe: Bool
}

/// `MyReactions`.
struct MyReactions: Codable, Sendable {
    struct Item: Codable, Equatable, Sendable {
        var key: String
        var kind: ReactionKind
        var at: String
    }

    var items: [Item]
    var nextCursor: String?
}

/// `ScoreRequest`.
struct ScoreRequest: Codable, Equatable, Sendable {
    var roundId: String
    var game: ScoreGame
    var points: Int
    var playedAt: String
}

/// `DailyRequest`.
struct DailyRequest: Codable, Equatable, Sendable {
    var date: String
    var solved: Bool
    var tries: Int
}

/// `ReportRequest` for a person.
struct ReportRequest: Codable, Sendable {
    enum Reason: String, Codable, Sendable { case spam, abuse, other }

    var username: String
    var reason: Reason
    var note: String?
}

/// The server's times: ISO 8601 with milliseconds.
enum ServerTime {
    private static let style = Date.ISO8601FormatStyle(includingFractionalSeconds: true)

    static func string(from date: Date) -> String {
        date.formatted(style)
    }

    static func date(from text: String) -> Date? {
        try? style.parse(text)
    }
}
