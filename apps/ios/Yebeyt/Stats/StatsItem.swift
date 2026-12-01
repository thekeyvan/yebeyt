import Foundation

/// The events the server counts: a fixed list, by name only. `game-finished` also carries the game's kind.
enum StatsEvent: Equatable, Sendable {
    case onboardingDone, signIn, falDone, falPairDone, challengeShared, inviteShared, messageSent, coupletKept
    case gameFinished(GameKind)

    var name: String {
        switch self {
        case .onboardingDone: "onboarding-done"
        case .signIn: "sign-in"
        case .falDone: "fal-done"
        case .falPairDone: "fal-pair-done"
        case .challengeShared: "challenge-shared"
        case .inviteShared: "invite-shared"
        case .messageSent: "message-sent"
        case .coupletKept: "couplet-kept"
        case .gameFinished: "game-finished"
        }
    }
}

/// One entry of `POST /v1/stats`: a screen by its plain name, or an event. Nothing else can be said, so no text,
/// username, code or path can get in.
enum StatsItem: Encodable, Equatable, Sendable {
    case view(ScreenName)
    case event(StatsEvent)

    private enum Keys: String, CodingKey { case view, event, kind }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: Keys.self)
        switch self {
        case .view(let screen):
            try container.encode(screen.statsName, forKey: .view)
        case .event(let event):
            try container.encode(event.name, forKey: .event)
            if case .gameFinished(let kind) = event { try container.encode(kind.rawValue, forKey: .kind) }
        }
    }
}

extension ScreenName {
    /// The name the usage stats send: lowercase Latin, never the Persian title and never anything typed.
    var statsName: String {
        switch self {
        case .home: "home"
        case .explore: "explore"
        case .games: "games"
        case .messages: "messages"
        case .me: "me"
        case .library: "library"
        case .book: "book"
        case .section: "section"
        case .poet: "poet"
        case .search: "search"
        case .mood: "mood"
        case .allPoets: "all-poets"
        case .gamesCatalog: "games-catalog"
        case .divan: "divan"
        case .privacy: "privacy"
        case .avatar: "avatar"
        case .invite: "invite"
        case .settings: "settings"
        case .badges: "badges"
        case .licenses: "licenses"
        case .chat: "chat"
        case .sharedDivan: "shared-divan"
        case .people: "people"
        case .contacts: "contacts"
        case .person: "person"
        case .leaderboard: "leaderboard"
        case .friends: "friends"
        case .friendRequests: "friend-requests"
        case .reader: "reader"
        case .daily: "daily"
        case .jigsaw: "jigsaw"
        case .poetGame: "poet-game"
        case .second: "second"
        case .bookGame: "book-game"
        case .match: "match"
        case .listen: "listen"
        case .lobby: "lobby"
        case .mosh: "mosh"
        case .duel: "duel"
        case .challenge: "challenge"
        case .fal: "fal"
        }
    }
}
