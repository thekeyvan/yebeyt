import Foundation
import Testing
@testable import Yebeyt

/// Slice «feat/empty-states», round B (games): the clock to tomorrow's puzzle, what counts as a game going on, a challenge that is
/// gone or offline, and the boards' launch arguments.
@MainActor
struct EmptyStatesBTests {
    // MARK: The clock to tomorrow's puzzle

    @Test func theCountdownIsHoursMinutesAndSecondsInPersianDigits() {
        #expect(DailyCountdown.text(seconds: 7 * 3600 + 12 * 60 + 40) == "۰۷:۱۲:۴۰")
        #expect(DailyCountdown.text(seconds: 0) == "۰۰:۰۰:۰۰")
        #expect(DailyCountdown.text(seconds: 59.2) == "۰۰:۰۱:۰۰")  // a started second counts
        #expect(DailyCountdown.text(seconds: 86_399) == "۲۳:۵۹:۵۹")
        #expect(DailyCountdown.text(seconds: -5) == "۰۰:۰۰:۰۰")
    }

    @Test func theCountdownRunsToTehranMidnight() {
        let day = TehranDay(key: "2026-11-23")!
        let now = day.start.addingTimeInterval(16 * 3600 + 47 * 60 + 20)
        let stats = GameStats(defaults: GameFixtures.defaults(), now: { now })
        #expect(stats.today == day)
        #expect(DailyCountdown.text(seconds: stats.secondsUntilNextDay) == "۰۷:۱۲:۴۰")
    }

    // MARK: A puzzle solved earlier

    @Test func theDailyDoneBoardSeedsAnEightDayStreakAndTodaysPoints() throws {
        let stats = GameStats(defaults: GameFixtures.defaults(), now: { GameFixtures.tehran("2026-11-23T08:30:00Z") })
        let deck = GameFixtures.deck(30)
        EmptyBoard.dailyDone.seed(stats: stats, deck: deck)
        let record = try #require(stats.daily(on: stats.today))
        #expect(record.outcome == .solved && record.tries.count == 2 && record.points > 0)
        #expect(stats.streak == 8)
        EmptyBoard.homeFriends.seed(stats: GameStats(defaults: GameFixtures.defaults()), deck: deck)  // other boards seed nothing
    }

    // MARK: Games going on

    private func games(_ items: [String]) async -> FriendGames {
        let stub = StubServer { _ in .json(200, #"{"items":[\#(items.joined(separator: ","))]}"#) }
        let games = FriendGames(session: signedInSession(stub.api), now: { MessageClock.now })
        await games.refreshMine()
        return games
    }

    @Test func onlyAnEndedGameLeavesTheTabWithNothingGoingOn() async {
        #expect(await !games([]).hasOpenGame)
        #expect(await !games([GameJSON.game(status: "done", winner: "niloofar", reason: "finished", turn: nil)]).hasOpenGame)
        #expect(await games([GameJSON.game(turn: #"{"username":"sara.ghazal","deadline":"2026-11-24T09:30:00.000Z"}"#)]).hasOpenGame)
        #expect(await games([GameJSON.game(status: "waiting", turn: nil)]).hasOpenGame)
    }

    @Test func theListOfMyGamesSaysWhetherItWasAskedAndAnswered() async {
        let down = FriendGames(session: signedInSession(StubServer { _ in .offline }.api), now: { MessageClock.now })
        #expect(!down.mineAsked && !down.mineLoaded)  // nothing is drawn about games with friends yet
        await down.refreshMine()
        #expect(down.mineAsked && !down.mineLoaded)  // asked but not answered: not «نوبت هیچ‌کس نیست»
        let empty = await games([])
        #expect(empty.mineAsked && empty.mineLoaded && !empty.hasOpenGame)
    }

    // MARK: A challenge that did not open

    @Test func aChallengeIsGoneForARefusalAndOfflineForTheConnection() async {
        func accept(_ response: StubServer.Response) async -> ChallengeAccept {
            let stub = StubServer { _ in response }
            let accept = ChallengeAccept(code: "7KQ2", session: signedInSession(stub.api))
            await accept.load()
            return accept
        }
        let gone = await accept(.json(404, #"{"error":"not_found"}"#))
        #expect(gone.isGone && !gone.failedOffline)
        let down = await accept(.offline)
        #expect(!down.isGone && down.failedOffline)
        let busy = await accept(.json(503, #"{"error":"unavailable"}"#))
        #expect(!busy.isGone && busy.failedOffline)
        let refused = await accept(.json(429, #"{"error":"rate_limited"}"#))
        #expect(!refused.isGone && !refused.failedOffline)
    }

    // MARK: The boards

    @Test func everyGamesBoardImpliesItsRouteAndStubs() {
        func implied(_ board: EmptyBoard) -> [String: Any] { EmptyBoard.merged(["beytEmpty": board.rawValue]) }
        #expect(implied(.dailyDone)["beytRoute"] as? String == "daily" && implied(.dailyDone)["beytSignedIn"] as? String == "1")
        #expect(LaunchOptions(implied(.dailyMissing)).dailyMissing)
        #expect(LaunchOptions(implied(.gameFailed)).route == .listen && EmptyBoard.gameFailed.poetrySession != nil)
        #expect(LaunchOptions(implied(.boardNoPoints)).board == .league)
        #expect(LaunchOptions(implied(.boardNoFriends)).board == .friends)
        #expect(LaunchOptions(implied(.boardNewWeek)).board == .global)
        #expect(LaunchOptions(implied(.badges)).route == .badges && LaunchOptions(implied(.badges)).fresh)
        #expect(PlayLaunchOptions(implied(.lobbyNoFriends)).route == .lobby)
        #expect(LaunchOptions(implied(.gamesFriends)).tab == .games)
        #expect(PlayLaunchOptions(implied(.challengeGone)).route == .challenge("7KQ2"))
        #expect(implied(.dailyDone)["beytRoute"] as? String == "daily")
        #expect(EmptyBoard.merged(["beytEmpty": "EmptyBadges", "beytFresh": "0"])["beytFresh"] as? String == "0", "what was typed stays")
    }

    @Test func theNewWeekBoardPutsMeOnTheGlobalList() throws {
        let defaults = GameFixtures.defaults()
        EmptyBoard.boardNoPoints.seedPrivacy(in: defaults)
        #expect(defaults.data(forKey: PrivacyStore.defaultsKey) == nil)
        EmptyBoard.boardNewWeek.seedPrivacy(in: defaults)
        let saved = try JSONDecoder().decode(PrivacySettings.self, from: #require(defaults.data(forKey: PrivacyStore.defaultsKey)))
        #expect(saved.inGlobalLeaderboard)
    }

    @Test func theFakeServerAnswersWhatEachBoardNeeds() {
        #expect(EmptyBoard.boardNoPoints.answer(path: "/v1/leaderboard/league")?.1.contains(#""rows":[]"#) == true)
        #expect(EmptyBoard.boardNoFriends.answer(path: "/v1/leaderboard/friends")?.1.contains(#""isMe":true"#) == true)
        #expect(EmptyBoard.boardNewWeek.answer(path: "/v1/leaderboard/global")?.1.contains(#""rows":[]"#) == true)
        #expect(EmptyBoard.lobbyNoFriends.answer(path: "/v1/me/friends")?.1.contains(#""items":[]"#) == true)
        #expect(EmptyBoard.gamesFriends.answer(path: "/v1/me/games")?.1 == #"{"items":[]}"#)
        #expect(EmptyBoard.challengeGone.answer(path: "/v1/challenges/7KQ2")?.0 == 404)
        #expect(EmptyBoard.boardNoPoints.answer(path: "/v1/leaderboard/friends") == nil)
    }

    @Test func aGameThatDidNotOpenOffersTheOtherGamesThatWorkOffline() {
        #expect(GameFailedView.offlineGames(besides: .listen) == [.jigsaw, .poet, .misra])
        #expect(GameFailedView.offlineGames(besides: .jigsaw) == [.poet, .misra, .book])
        #expect(GameFailedView.offlineGames(besides: .match).count == 3)
    }

    @Test func theNotFoundLineIsOneStringEverywhere() {
        #expect(NotFoundState.message == "شاید لینکش کامل نبوده، یا این کتاب، بازی یا آدم دیگه اینجا نیست.")
    }
}
