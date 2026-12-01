import Foundation
import Testing
@testable import Yebeyt

private final class Recorder: StatsTransport, @unchecked Sendable {
    private let lock = NSLock()
    private var bodies: [Data] = []
    var fails = false
    var sent: [Data] { lock.withLock { bodies } }

    func send(_ body: Data) async throws {
        lock.withLock { bodies.append(body) }
        if fails { throw URLError(.notConnectedToInternet) }
    }
}

@MainActor
struct StatsTests {
    /// The server's enum lists (`apps/server`, `/v1/stats`), copied here.
    private static let serverEvents: Set<String> = [
        "onboarding-done", "sign-in", "fal-done", "fal-pair-done", "game-finished", "challenge-shared", "invite-shared", "message-sent", "couplet-kept",
    ]
    private static let serverKinds: Set<String> = ["daily", "jigsaw", "poet", "misra", "book", "match", "listen", "mosh", "duel"]
    private static let context = StatsContext(version: "2.0.1", system: "18.1", device: "phone", lang: "fa")

    private func make(
        _ transport: Recorder = Recorder(), allowed: Bool = true, now: @escaping () -> Date = { .now }
    ) -> (StatsCenter, Recorder, UserDefaults) {
        let defaults = UserDefaults(suiteName: "stats-\(UUID().uuidString)")!
        let center = StatsCenter(transport: transport, allowed: allowed, defaults: defaults, interval: .seconds(3600), now: now, context: { Self.context })
        return (center, transport, defaults)
    }

    private func json(_ data: Data) throws -> [String: Any] {
        try #require(try JSONSerialization.jsonObject(with: data) as? [String: Any])
    }

    @Test func theBodyHasOnlyTheAllowedKeysAndValues() async throws {
        let (center, transport, _) = make()
        center.view(.reader)
        center.event(.gameFinished(.jigsaw))
        center.event(.signIn)
        await center.flush()
        let body = try json(#require(transport.sent.first))
        #expect(Set(body.keys) == ["app", "version", "system", "device", "lang", "visitor", "items"])
        #expect(body["app"] as? String == "ios")
        #expect(body["version"] as? String == "2.0.1")
        #expect(body["system"] as? String == "18.1")
        #expect(body["device"] as? String == "phone")
        #expect(body["lang"] as? String == "fa")
        let visitor = try #require(body["visitor"] as? String)
        #expect(UUID(uuidString: visitor) != nil)
        let items = try #require(body["items"] as? [[String: String]])
        #expect(items == [["view": "reader"], ["event": "game-finished", "kind": "jigsaw"], ["event": "sign-in"]])
    }

    @Test func everyEventAndKindIsOneTheServerKnows() throws {
        let events: [StatsEvent] = [.onboardingDone, .signIn, .falDone, .falPairDone, .challengeShared, .inviteShared, .messageSent, .coupletKept] + GameKind.allCases.map { .gameFinished($0) }
        #expect(Set(events.map(\.name)) == Self.serverEvents)
        #expect(Set(GameKind.allCases.map(\.rawValue)) == Self.serverKinds)
        for event in events {
            let item = try json(JSONEncoder().encode(StatsItem.event(event)))
            #expect(Self.serverEvents.contains(item["event"] as? String ?? ""))
            #expect(item["kind"] == nil || event.name == "game-finished")
        }
    }

    @Test func everyScreenHasAPlainLatinName() {
        let names = ScreenName.allCases.map(\.statsName)
        #expect(Set(names).count == names.count)
        for name in names { #expect(name.range(of: "^[a-z0-9-]{1,32}$", options: .regularExpression) != nil) }
    }

    @Test func offSendsNothingAndClearsTheQueue() async {
        let (center, transport, defaults) = make()
        center.view(.home)
        center.isEnabled = false
        #expect(center.queue.isEmpty)
        center.view(.explore)
        await center.flush()
        #expect(center.queue.isEmpty)
        #expect(transport.sent.isEmpty)
        #expect(defaults.data(forKey: StatsCenter.visitorKey) == nil)
        center.isEnabled = true
        center.view(.home)
        await center.flush()
        #expect(transport.sent.count == 1)
    }

    @Test func onByDefault() {
        #expect(make().0.isEnabled)
    }

    @Test func theIdIsTheSameInADayAndNewTheNextDay() {
        var date = Date(timeIntervalSince1970: 1_800_000_000)
        let (center, _, _) = make(now: { date })
        let first = center.visitor()
        #expect(center.visitor() == first)
        date.addTimeInterval(60 * 60 * 36)
        #expect(center.visitor() != first)
    }

    @Test func notAllowedSendsAndKeepsNothing() async {
        let (center, transport, _) = make(allowed: false)
        center.view(.home)
        #expect(center.queue.isEmpty)
        await center.flush()
        #expect(transport.sent.isEmpty)
    }

    @Test func debugTestAndFreshLaunchesAreNotAllowed() {
        #expect(!StatsCenter.isAllowed(debug: true, environment: [:], arguments: []))
        #expect(!StatsCenter.isAllowed(debug: false, environment: ["XCTestConfigurationFilePath": "/x"], arguments: []))
        #expect(!StatsCenter.isAllowed(debug: false, environment: [:], arguments: ["-beytFresh", "1"]))
        #expect(StatsCenter.isAllowed(debug: false, environment: [:], arguments: []))
        #expect(!StatsCenter.isAllowed())  // this process is a debug build and a test
    }

    @Test func theQueueKeepsTheNewest50() {
        let (center, _, _) = make()
        for _ in 0..<60 { center.view(.home) }
        center.event(.signIn)
        #expect(center.queue.count == 50)
        #expect(center.queue.last == .event(.signIn))
    }

    @Test func aFailingTransportDropsTheBatchAndDoesNotRetry() async {
        let transport = Recorder()
        transport.fails = true
        let (center, _, _) = make(transport)
        center.view(.home)
        await center.flush()
        #expect(center.queue.isEmpty)
        await center.flush()
        #expect(transport.sent.count == 1)
    }

    @Test func versionsAreCleanedToDigitsAndDots() {
        #expect(StatsContext.clean("18.1") == "18.1")
        #expect(StatsContext.clean("2.0.0-beta") == "2.0.0")
        #expect(StatsContext.clean(nil) == "0")
    }
}

private final class Quiet: StatsTransport {
    func send(_ body: Data) async throws {}
}

@MainActor
struct StatsHookTests {
    private func center() -> StatsCenter {
        StatsCenter(transport: Quiet(), allowed: true, defaults: UserDefaults(suiteName: "stats-\(UUID().uuidString)")!, interval: .seconds(3600))
    }

    private func games(_ stats: StatsCenter, _ handler: @escaping @Sendable (StubServer.Request) -> StubServer.Response) -> FriendGames {
        let games = FriendGames(session: signedInSession(StubServer(handler).api), now: { MessageClock.now })
        games.stats = stats
        return games
    }

    private let done = GameJSON.game(kind: "duel", status: "done", winner: "sara.ghazal", reason: "resigned", turn: nil)

    @Test func aResignThatAnswersBeforeTheEventCountsTheEndOnce() async {
        let stats = center()
        let done = done
        let games = games(stats) { request in
            request.path == "/v1/games/g1" ? .json(200, GameJSON.game(kind: "duel", turn: nil)) : .json(200, done)
        }
        await games.load("g1")
        #expect(await games.resign("g1") == nil)
        #expect(stats.queue == [.event(.gameFinished(.duel))])
        games.handle(.gameEnded(gameId: "g1", winner: "sara.ghazal", reason: .resigned, scores: [], couplets: []))
        #expect(stats.queue.count == 1)  // the live event after the reply does not count it again
    }

    @Test func aGameThatEndedWhileTheSocketWasDownCountsWhenItIsReloaded() async {
        let stats = center()
        let counter = Counter()
        let done = done
        let games = games(stats) { _ in .json(200, counter.next() == 0 ? GameJSON.game(kind: "mosh") : done.replacingOccurrences(of: "duel", with: "mosh")) }
        await games.load("g1")
        #expect(stats.queue.isEmpty)
        await games.load("g1")
        #expect(stats.queue == [.event(.gameFinished(.mosh))])
        await games.load("g1")
        #expect(stats.queue.count == 1)  // already done: not counted again
    }

    @Test func aGameFirstSeenAsDoneIsNotCounted() async {
        let stats = center()
        let done = done
        let games = games(stats) { _ in .json(200, done) }
        await games.load("g1")
        #expect(stats.queue.isEmpty)
    }

    @Test func aTextSentFromACardCountsOnceAfterItWentThrough() async {
        let stats = center()
        let stub = StubServer { request in
            switch request.path {
            case "/v1/conversations": .json(200, #"{"id":"c1","other":\#(MessageJSON.person)}"#)
            case "/v1/conversations/c1/messages": .json(201, MessageJSON.message(id: "m1", fromMe: true, text: "سلام"))
            default: .json(404, "{}")
            }
        }
        let center = MessagesCenter(session: signedInSession(stub.api))
        center.stats = stats
        _ = await center.sendText("سلام", to: "sara")
        #expect(stats.queue == [.event(.messageSent)])
        let closed = MessagesCenter(session: signedInSession(StubServer { _ in .json(403, #"{"error":"messages_closed"}"#) }.api))
        closed.stats = stats
        _ = await closed.sendText("سلام", to: "sara")
        #expect(stats.queue.count == 1)  // a refused send is not counted
    }
}

private final class Counter: @unchecked Sendable {
    private let lock = NSLock()
    private var value = -1
    func next() -> Int { lock.withLock { value += 1; return value } }
}
