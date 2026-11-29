import Foundation
import Testing
@testable import Yebeyt

/// Slice «fix/empty-cases»: what the models say when there is nothing, or it did not come.
@MainActor
struct EmptyCasesTests {
    // MARK: Couplet picker

    @Test func thePickerSaysNothingWhileTheDivanLoads() {
        #expect(CoupletPickerState.of(searching: false, divanLoaded: false, divanCount: 0, searched: false, foundCount: 0, corpusFailed: false) == .loading)
        #expect(CoupletPickerState.of(searching: false, divanLoaded: true, divanCount: 0, searched: false, foundCount: 0, corpusFailed: false) == .divanEmpty)
        #expect(CoupletPickerState.of(searching: false, divanLoaded: true, divanCount: 3, searched: false, foundCount: 0, corpusFailed: false) == .results)
    }

    @Test func thePickerSaysNotFoundOnlyAfterASearchFinished() {
        #expect(CoupletPickerState.of(searching: true, divanLoaded: true, divanCount: 3, searched: false, foundCount: 0, corpusFailed: false) == .loading)
        #expect(CoupletPickerState.of(searching: true, divanLoaded: true, divanCount: 3, searched: true, foundCount: 0, corpusFailed: false) == .notFound)
        #expect(CoupletPickerState.of(searching: true, divanLoaded: true, divanCount: 3, searched: true, foundCount: 2, corpusFailed: false) == .results)
        #expect(CoupletPickerState.of(searching: true, divanLoaded: false, divanCount: 0, searched: false, foundCount: 0, corpusFailed: true) == .failed)
    }

    // MARK: Couplet index

    @Test func theCorpusStoreReportsAFailureAndClearsItOnSuccess() async {
        let store = CorpusStore()
        #expect(!store.failed)
        let first = await store.corpus { nil }
        #expect(first == nil && store.failed)
        let second = await store.corpus { CoupletCorpus(poems: [], popularity: [:]) }
        #expect(second != nil && !store.failed)
    }

    // MARK: Games with friends

    private func rig(_ handler: @escaping @Sendable (StubServer.Request) -> StubServer.Response) -> FriendGames {
        let stub = StubServer(handler)
        let session = Session(api: stub.api, store: KeychainStore(service: "com.yebeyt.tests.\(UUID().uuidString)"), fake: APIUser(
            id: "u1", username: "niloofar", displayName: nil, usernameChangedAt: nil, createdAt: "2026-11-23T08:00:00.000Z", providers: [.apple]
        ))
        return FriendGames(session: session)
    }

    @Test func aGameThatIsNotThereIsGoneAndOneThatDidNotComeIsOffline() async {
        let missing = rig { _ in .json(404, #"{"error":"not_found"}"#) }
        await missing.load("g9")
        #expect(missing.loadFailures["g9"] == .gone)
        let offline = rig { _ in .offline }
        await offline.load("g9")
        #expect(offline.loadFailures["g9"] == .offline)
        let busy = rig { _ in .jsonWithHeaders(503, #"{"error":"busy"}"#, ["Retry-After": "2"]) }
        await busy.load("g9")
        #expect(busy.loadFailures["g9"] == .offline)
    }

    @Test func aGameThatIsKnownKeepsShowingWhenALaterReadFails() async {
        let games = rig { _ in .json(200, GameJSON.game(id: "g1")) }
        await games.load("g1")
        #expect(games.game("g1") != nil && games.loadFailures["g1"] == nil)
        let failing = rig { _ in .offline }
        await failing.load("g1")
        #expect(failing.loadFailures["g1"] == .offline)
    }

    // MARK: Lobby

    @Test func theLobbyKnowsWhenFriendsCameEmptyAndWhenTheyDidNot() async {
        func lobby(_ answer: StubServer.Response) async -> LobbyModel {
            let stub = StubServer { _ in answer }
            let session = Session(api: stub.api, store: KeychainStore(service: "com.yebeyt.tests.\(UUID().uuidString)"), fake: APIUser(
                id: "u1", username: "niloofar", displayName: nil, usernameChangedAt: nil, createdAt: "2026-11-23T08:00:00.000Z", providers: [.apple]
            ))
            let model = LobbyModel(start: LobbyStart(), session: session)
            #expect(model.friendsState == .loading && !model.hasNoFriends)
            await model.loadFriends()
            return model
        }
        let none = await lobby(.json(200, #"{"items":[],"nextCursor":null}"#))
        #expect(none.friendsState == .loaded && none.hasNoFriends)
        let failed = await lobby(.offline)
        #expect(failed.friendsState == .failed && !failed.hasNoFriends)
        let some = await lobby(.json(200, #"{"items":[{"username":"sara.ghazal","displayName":null,"avatar":null,"canPlay":true}],"nextCursor":null}"#))
        #expect(some.friendsState == .loaded && !some.hasNoFriends)
    }

    // MARK: Chat

    @Test func aChatWhoseLoadFailsInAnyWayIsFailedNotLoadingForEver() async {
        let stub = StubServer { _ in .data(Data("not json".utf8)) }
        let model = ChatModel(conversation: Conversation(id: "c1", other: ChatPerson(username: "sara", displayName: nil, avatar: nil, online: nil)), session: signedInSession(stub.api))
        await model.load()
        if case .failed = model.phase {} else { Issue.record("phase is \(model.phase)") }
    }

    // MARK: Shared divan chips

    @Test func aChipThatMatchesNothingHasItsOwnLine() async {
        let stub = StubServer { request in
            if request.method == "GET", request.path == "/v1/shared-divans" { return .json(200, SharedDivanTests.divans) }
            if request.query.contains("by=them") { return .json(200, SharedDivanTests.items([], total: 4, mine: 4, theirs: 0)) }
            if request.query.contains("by=me") { return .json(200, SharedDivanTests.items([], total: 4, mine: 0, theirs: 4)) }
            return .json(200, SharedDivanTests.items([SharedDivanTests.hafez, SharedDivanTests.saadi], total: 2, mine: 1, theirs: 1))
        }
        let model = SharedDivanModel(username: "sara", session: signedInSession(stub.api))
        await model.load()
        #expect(model.chipEmptyLine(name: "سارا") == nil)
        await model.select(.them)
        #expect(model.chipEmptyLine(name: "سارا") == "سارا هنوز بیتی نذاشته")
        await model.select(.me)
        #expect(model.chipEmptyLine(name: "سارا") == "هنوز بیتی نذاشتی")
        await model.select(.poet("nobody"))
        #expect(model.chipEmptyLine(name: "سارا") == "از این شاعر بیتی نیست")
    }

    @Test func aDivanThatIsReallyEmptyKeepsTheEmptyDivanLine() async {
        let stub = StubServer { request in
            request.path == "/v1/shared-divans" ? .json(200, SharedDivanTests.divans) : .json(200, SharedDivanTests.items([], total: 0, mine: 0, theirs: 0))
        }
        let model = SharedDivanModel(username: "sara", session: signedInSession(stub.api))
        await model.load()
        await model.select(.them)
        #expect(model.chipEmptyLine(name: "سارا") == nil)
    }

    // MARK: Feed

    @Test func theFeedSaysLoadedOrFailedSoAnEmptyCardIsNotAGuess() async {
        let env = SignedInStub { _ in .json(200, #"{"items":[],"nextCursor":null}"#) }
        defer { env.cleanUp() }
        let feed = FeedModel(session: env.session)
        #expect(!feed.loaded && !feed.failed)
        await feed.refresh()
        #expect(feed.loaded && !feed.failed && feed.entries.isEmpty)
        env.respond { _ in .offline }
        await feed.refresh()
        #expect(feed.failed && feed.loaded)  // it came once; the card for «نرسید» is shown only when it never did
        let never = FeedModel(session: env.session)
        await never.refresh()
        #expect(never.failed && !never.loaded)
    }

    // MARK: A new player

    @Test func aNewPlayersLineSaysHowFarTheyAre() {
        #expect(NewPlayer.summary(points: 0, streak: 0) == "نوآموز · ۰ امتیاز · رشته ۰ روز")
    }

    @Test func theLaunchArgumentsForTheEmptyGames() {
        let options = LaunchOptions(["beytRoute": "daily", "beytDailyMissing": 1, "beytJigsawFails": "1"])
        #expect(options.dailyMissing && options.jigsawFails)
        #expect(!LaunchOptions([:]).dailyMissing && !LaunchOptions([:]).jigsawFails)
    }

    @Test func goingHomeClosesWhateverWasPushed() {
        let app = AppModel(tab: .me, mePath: [.settings], messagesPath: [.friendRequests])
        app.goHome()
        #expect(app.selectedTab == .home && app.mePath.isEmpty && app.messagesPath.isEmpty && app.explorePath.isEmpty)
    }
}
