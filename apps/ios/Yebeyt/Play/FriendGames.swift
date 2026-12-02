import Foundation
import Observation

/// Why a game could not be opened: no way to the server (try again), or the server has no such game for me (gone, or ended).
enum GameLoadFailure: Equatable, Sendable {
    case offline, gone

    init(_ error: any Error) {
        switch error as? APIError {
        case .network?, .busy?: self = .offline
        default: self = .gone
        }
    }
}

/// Why a game could not be joined by its code: no such game (or it is over), somebody took the seat first, or no way to the server.
enum JoinFailure: Error, Equatable, Sendable {
    case gone, full, offline
}

/// The games with friends of this phone: the games I know (by id), the live state of a رودررو, and the calls that
/// play them. Live events and the lists meet here, as in `MessagesCenter`; the screens only read it.
@MainActor @Observable
final class FriendGames {
    let session: Session
    private(set) var games: [String: FriendGame] = [:]
    /// The ids of my games from the last read of `/v1/me/games`, newest first.
    private(set) var mineIDs: [String] = []
    /// The list of my games has been asked for once (answered or not), and whether it was answered: the بازی tab shows nothing about
    /// games with friends before the first, and «نوبت هیچ‌کس نیست» only after the second.
    private(set) var mineAsked = false
    private(set) var mineLoaded = false
    private(set) var duels: [String: DuelState] = [:]
    /// The two rings of each فال دونفره that is open on this phone.
    private(set) var fals: [String: FalPairHold] = [:]
    /// Who got the card of each game that waits (when it was made, or by `invite`), for the invite block to say «دعوت شد».
    private(set) var invitedByGame: [String: Set<String>] = [:]
    /// Why a game that is not known could not be read (a game already known keeps showing when a later read fails).
    private(set) var loadFailures: [String: GameLoadFailure] = [:]
    /// Sends a text over the live socket; false when it is not open.
    @ObservationIgnored var sendLive: (@MainActor (String) async -> Bool)?
    /// A line to show for a moment over the tabs (a guest answered my challenge).
    @ObservationIgnored var toast: (@MainActor (String) -> Void)?
    @ObservationIgnored private let now: @MainActor () -> Date
    /// A counter that orders what happens here: a read (or a move's answer) that was asked for before a live event came is older
    /// than that event, and must not put the game back.
    @ObservationIgnored private var tick = 0
    @ObservationIgnored private var touched: [String: Int] = [:]

    /// Where the end of a game is counted; tests give their own.
    @ObservationIgnored var stats = StatsCenter.shared

    init(session: Session, now: @escaping @MainActor () -> Date = { .now }) {
        self.session = session
        self.now = now
    }

    var me: String? { session.user?.username }

    func game(_ id: String) -> FriendGame? { games[id] }

    /// A game of mine is going or waiting for the other person (the بازی tab has something to show besides «نوبت هیچ‌کس نیست»).
    var hasOpenGame: Bool { mineIDs.contains { games[$0].map { $0.status != .done } ?? false } }

    // MARK: Which game is most urgent

    /// The مشاعره game where it is my turn and the time runs out first; nil when no turn is mine.
    var urgentMosh: FriendGame? {
        guard let me else { return nil }
        return mineIDs.compactMap { games[$0] }
            .filter { $0.kind == .mosh && $0.status == .active && $0.turn?.username == me }
            .min { ($0.turn?.deadline ?? .distantFuture) < ($1.turn?.deadline ?? .distantFuture) }
    }

    // MARK: Reading

    func refreshMine() async {
        let ticket = nextTick()
        defer { mineAsked = true }
        guard let list = try? await session.authorized({ try await self.session.api.myGames(token: $0) }) else { return }
        mineLoaded = true
        mineIDs = list.map(\.id)
        for game in list { store(game, asked: ticket) }
    }

    /// One game with its couplets or rounds. Nothing changes when it can't be read, but a game I don't know yet says why.
    @discardableResult
    func load(_ id: String) async -> FriendGame? {
        let ticket = nextTick()
        loadFailures[id] = nil
        do {
            let game = try await session.authorized { try await self.session.api.game(id: id, token: $0) }
            store(game, asked: ticket)
        } catch {
            if games[id] == nil { loadFailures[id] = GameLoadFailure(error) }
        }
        return games[id]
    }

    /// The socket (re)connected: events were missed, so what is open is read again.
    func reconnected() async {
        for id in fals.keys { fals[id]?.clear() }  // the server let go of my finger with my last socket; the other's may have lifted unseen
        await refreshMine()
        for game in games.values where game.status != .done { await load(game.id) }
    }

    // MARK: Playing

    /// Makes a game and sends the invitations. The line to show when it failed is the error's.
    func create(kind: FriendGame.Kind, turnSeconds: Int?, invite: [String]) async throws -> GameCreated {
        let made = try await session.authorized { try await self.session.api.createGame(kind: kind, turnSeconds: turnSeconds, invite: invite, token: $0) }
        store(made.game)
        invitedByGame[made.game.id] = Set(made.invited)
        PushPermission.shared.askInContext(.game)
        return made
    }

    /// Sends the card of a game that waits to more people. Throws what the server said.
    func invite(_ id: String, usernames: [String]) async throws -> GameInvited {
        let result = try await session.authorized { try await self.session.api.inviteToGame(id: id, usernames: usernames, token: $0) }
        // Somebody who already has the card (`already_invited`) counts as invited: the row says «دعوت شد».
        invitedByGame[id, default: []].formUnion(result.invited + result.skipped.filter { $0.reason == "already_invited" }.map(\.username))
        return result
    }

    /// The link of a game, `yebeyt.com/g/<code>`: takes the seat by its code. The game, or why not.
    func join(code: String) async -> Result<FriendGame, JoinFailure> {
        do {
            let ticket = nextTick()
            let game = try await session.authorized { try await self.session.api.joinGame(code: code, token: $0) }
            store(game, asked: ticket)
            PushPermission.shared.askInContext(.game)
            return .success(game)
        } catch let error as APIError {
            switch error {
            case .server(404, _, _): return .failure(.gone)
            case .server(409, _, _): return .failure(.full)
            default: return .failure(.offline)
            }
        } catch {
            return .failure(.offline)
        }
    }

    /// «بزن بریم»: takes the seat by the game's id. Returns the line to show when it failed.
    func join(_ id: String) async -> String? {
        do {
            let ticket = nextTick()
            let game = try await session.authorized { try await self.session.api.joinGame(id: id, token: $0) }
            store(game, asked: ticket)
            PushPermission.shared.askInContext(.game)
            return nil
        } catch let error as APIError {
            return PlayCopy.gameError(error)
        } catch {
            return nil
        }
    }

    /// Plays a couplet. Returns the line to show when the move was refused.
    func play(_ candidate: MoshCandidate, in id: String) async -> String? {
        let letter = games[id].flatMap { MoshState(game: $0, me: me ?? "").requiredLetter }
        do {
            let ticket = nextTick()
            let game = try await session.authorized {
                try await self.session.api.playMove(gameId: id, key: candidate.key, m1: candidate.couplet.m1, m2: candidate.couplet.m2, token: $0)
            }
            store(game, asked: ticket)
            return nil
        } catch let error as APIError {
            if error.code == .turnOver || error.code == .notYourTurn || error.code == .gameNotActive { await load(id) }  // the game moved on
            return PlayCopy.moveError(error, letter: letter)
        } catch {
            return nil
        }
    }

    /// «کم آوردم»: the other player wins.
    func resign(_ id: String) async -> String? {
        do {
            let ticket = nextTick()
            let game = try await session.authorized { try await self.session.api.resign(gameId: id, token: $0) }
            store(game, asked: ticket)
            return nil
        } catch let error as APIError {
            if error.code == .gameNotActive { await load(id) }
            return PlayCopy.moveError(error, letter: nil)
        } catch {
            return nil
        }
    }

    // MARK: فال دونفره

    /// Makes a فال دونفره for a friend, or for a link (no friend). The line to show when it failed is the error's.
    func createFal(with friend: String?) async throws -> FriendGame {
        let made = try await session.authorized { try await self.session.api.createFalGame(with: friend, token: $0) }
        store(made.game)
        PushPermission.shared.askInContext(.game)
        return made.game
    }

    func fal(_ id: String) -> FalPairHold { fals[id] ?? FalPairHold() }

    /// My finger went down or lifted: the ring follows at once and the other player is told (the returned task is that send).
    /// A press that could not be sent (the socket is not open) is taken back.
    @discardableResult
    func holdFal(_ id: String, holding: Bool) -> Task<Void, Never>? {
        var state = fal(id)
        let at = now()
        guard holding ? state.press(at: at) : state.release(at: at) else { return nil }
        fals[id] = state
        return Task {
            let sent = await sendLive?(LiveEvent.falHoldFrame(gameId: id, holding: holding)) ?? false
            guard !sent, holding, var again = fals[id], again.fingerDown else { return }
            again.release(at: now())  // the press did not leave the phone: the ring goes back and the finger can try again
            fals[id] = again
            toast?(PlayCopy.holdNotSent)
        }
    }

    /// The app left the front: a finger that was down is lifted (and the other player told), as the touch is cancelled with no end.
    @discardableResult
    func appLeftFront() -> [Task<Void, Never>] {
        fals.filter { $0.value.fingerDown }.keys.compactMap { holdFal($0, holding: false) }
    }

    /// A frame of the animation: the rings move on.
    func advanceFal(_ id: String) {
        guard var state = fals[id], state.isActive else { return }
        state.advance(to: now())
        fals[id] = state
    }

    // MARK: رودررو


    /// The live state of a duel: what the events have told so far, or a fresh one from the game. A game that is done
    /// (read after a reconnect, or opened from a list) has its end from the game itself.
    func duel(_ id: String) -> DuelState? {
        guard let me, let game = games[id], let other = game.other(than: me) else { return nil }
        var state = duels[id] ?? DuelState(gameID: id, me: me, other: other.username)
        if game.status == .done, !state.isEnded, let reason = game.endReason {
            let scores = game.players.map { GameScore(username: $0.username, score: $0.score) }
            state.apply(.gameEnded(gameId: id, winner: game.winner, reason: reason, scores: scores, couplets: game.rounds))
        }
        return state
    }

    /// I choose an option: it is shown at once and sent over the socket.
    func answer(_ option: Int, in id: String) async {
        guard var state = duel(id), state.choose(option), let round = state.question?.round else { return }
        duels[id] = state
        let sent = await sendLive?(LiveEvent.duelAnswerFrame(gameId: id, round: round, option: option)) ?? false
        guard !sent, var again = duels[id], again.chosen == option, again.question?.round == round else { return }
        again.undoChoice()  // the answer did not leave the phone: the choice is taken back and can be made again
        duels[id] = again
        toast?(PlayCopy.answerNotSent)
    }

    // MARK: Events

    func handle(_ event: LiveEvent) {
        switch event {
        case .gameStarted(let game): touched[game.id] = nextTick()
        case .gameMove(let id, _, _), .gameTurn(let id, _, _), .gameEnded(let id, _, _, _, _), .falOpened(let id, _): touched[id] = nextTick()
        default: break
        }
        switch event {
        case .gameStarted(let game):
            store(game)
        case .gameMove(let id, let move, let scores):
            guard var game = games[id] else { return }
            if !game.moves.contains(where: { $0.n == move.n }) { game.moves.append(move) }
            apply(scores, to: &game)
            games[id] = game
        case .gameTurn(let id, let username, let deadline):
            games[id]?.turn = GameTurn(username: username, deadline: deadline)
        case .gameEnded(let id, let winner, let reason, let scores, let couplets):
            guard var game = games[id] else { return }
            if game.status != .done { countEnd(of: game) }
            game.status = .done
            game.winner = winner
            game.endReason = reason
            game.endedAt = now()
            game.turn = nil
            if !couplets.isEmpty { game.rounds = couplets }
            apply(scores, to: &game)
            games[id] = game
            applyToDuel(event, in: id)
        case .falHold(let id, let username, let holding):
            guard username != me else { return }
            fals[id, default: FalPairHold()].theirHold(holding, at: now())
        case .falReset(let id):
            fals[id]?.reset(at: now())
        case .falOpened(let id, let path):
            games[id]?.falPath = path
            games[id]?.status = .done
            fals[id, default: FalPairHold()].open(path: path)
        case .duelQuestion(let question):
            applyToDuel(event, in: question.gameId)
        case .duelAnswered(let id, _, _), .duelRound(let id, _, _, _, _):
            applyToDuel(event, in: id)
        case .challengeResult(_, _, let result):
            if result.username == nil { toast?("\(result.name) توی چالشت \(PersianDigits.string(result.score)) از ۱۰ گرفت") }
        default:
            break
        }
    }

    private func applyToDuel(_ event: LiveEvent, in id: String) {
        guard games[id]?.kind != .fal, var state = duel(id) else { return }
        state.apply(event, now: now())
        duels[id] = state
    }

    private func apply(_ scores: [GameScore], to game: inout FriendGame) {
        for score in scores {
            if let index = game.players.firstIndex(where: { $0.username == score.username }) { game.players[index].score = score.score }
        }
    }

    /// Keeps what a list or an event brought, with the couplets and rounds the game already had when the new one has none.
    private func nextTick() -> Int {
        tick += 1
        return tick
    }

    /// A مشاعره or رودررو went from not done to done: counted once, by whichever of the live event, the move's reply or a reload tells first.
    private func countEnd(of game: FriendGame) {
        if game.kind != .fal { stats.event(.gameFinished(game.kind == .duel ? .duel : .mosh)) }
    }

    private func store(_ game: FriendGame, asked ticket: Int? = nil) {
        if let ticket, (touched[game.id] ?? 0) > ticket { return }  // an event came after this was asked: it is the older word
        var merged = game
        if let old = games[game.id], old.status != .done, game.status == .done { countEnd(of: game) }
        if let old = games[game.id] {
            if game.moves.isEmpty { merged.moves = old.moves }
            if game.rounds.isEmpty { merged.rounds = old.rounds }
        }
        games[game.id] = merged
        // A فال دونفره is not one of the games of the بازی tab (the server leaves it out of that list too).
        if game.kind != .fal, let me, game.player(me) != nil, !mineIDs.contains(game.id) { mineIDs.insert(game.id, at: 0) }
        if game.kind == .fal, let path = game.falPath { fals[game.id, default: FalPairHold()].open(path: path) }
    }

    /// Signed out: nothing of the account stays in memory.
    func reset() {
        games = [:]
        mineIDs = []
        duels = [:]
        fals = [:]
        mineAsked = false
        mineLoaded = false
    }
}
