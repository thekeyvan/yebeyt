import Foundation

/// A quiz game open in front of the tabs.
enum QuizStart: Equatable, Sendable {
    case poet
    /// مصراع دوم, of the whole deck or (from a poet's page) of one poet only.
    case misra(poet: String?)
    case book
    case listen
    /// حدس شاعر with exactly these couplets, in this order (a challenge).
    case poetItems([GameCouplet])

    var kind: GameKind {
        switch self {
        case .poet, .poetItems: .poet
        case .misra: .misra
        case .book: .book
        case .listen: .listen
        }
    }
}

/// Where the fal opens: the intro, the list of past fals, a fal's result (with the day it was taken, today when left out) or
/// its card to share, «فال با یه دوست» (who to take it with) or the فال دونفره itself.
enum FalStart: Equatable, Hashable, Sendable {
    case intro
    case history
    case result(String, day: TehranDay? = nil)
    case share(String)
    case friend
    case pair(FalPairStart)
}

/// What opens a فال دونفره: a friend to make the game for, or a game that exists (an invitation, a link game).
struct FalPairStart: Equatable, Hashable, Sendable {
    var gameID: String?
    var friend: PersonShort?
    /// It was opened from the list of friends, so closing goes back there; else closing leaves the fal.
    var fromList = false
}

/// A game open in front of the tabs.
enum GameRoute: Equatable, Identifiable, Sendable {
    case daily
    case jigsaw(JigsawStart)
    case quiz(QuizStart)
    case match
    /// «بازی با دوست».
    case lobby(LobbyStart)
    /// مشاعره and رودررو with a friend, by the game's id.
    case mosh(String)
    case duel(String)
    /// The board of a challenge opened by its code (`yebeyt.com/c/<code>`).
    case challenge(String)
    /// A game that waits, opened by its link (`yebeyt.com/g/<code>`): joined by the code, then opened by its kind.
    case gameLink(String)
    /// جورچین or حدس شاعر played first for a challenge that goes to these friends afterwards.
    case challengeRound(ChallengeGame, invite: [String])
    /// «فال حافظ», over the tabs like a game.
    case fal(FalStart)

    var id: String {
        switch self {
        case .daily: "daily"
        case .jigsaw(let start): "jigsaw \(start)"
        case .quiz(let start): "quiz \(start)"
        case .match: "match"
        case .lobby(let start): "lobby \(start)"
        case .mosh(let id): "mosh \(id)"
        case .duel(let id): "duel \(id)"
        case .challenge(let code): "challenge \(code)"
        case .gameLink(let code): "gameLink \(code)"
        case .challengeRound(let game, let invite): "challengeRound \(game) \(invite)"
        case .fal(let start): "fal \(start)"
        }
    }
}
