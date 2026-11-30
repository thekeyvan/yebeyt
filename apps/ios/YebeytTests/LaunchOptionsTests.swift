import Foundation
import Testing
@testable import Yebeyt

struct JigsawStartTests {
    private let poem = Poem(
        id: 1, title: "غزل ۳", path: "/hafez/ghazal/sh3", summary: nil, rhythm: nil,
        couplets: (0..<4).map { Couplet(m1: "بنی آدم اعضای یکدیگرند", m2: "که در آفرینش ز یک گوهرند \($0)", meaning: $0 == 2 ? "معنی" : nil, ai: $0 == 2 ? true : nil) }
    )

    private func opening(_ start: JigsawStart) -> [GameCouplet] {
        start.opening(from: poem, poetSlug: "hafez", poetName: "حافظ", bookTitle: "دیوان حافظ")
    }

    @Test func aCoupletOpensWithOnlyThatCouplet() {
        let couplets = opening(.couplet(poem: poem.path, index: 2))
        #expect(couplets.map(\.index) == [2])
        #expect(couplets[0].id == "/hafez/ghazal/sh3#2" && couplets[0].meaning == "معنی" && couplets[0].meaningIsAI)
        #expect(couplets[0].source == "حافظ · دیوان حافظ")
    }

    @Test func aPoemOpensWithAllItsCoupletsInOrder() {
        #expect(opening(.poem(poem.path)).map(\.index) == [0, 1, 2, 3])
    }

    @Test func theDeckOpensWithNothingAndABadIndexWithNothing() {
        #expect(opening(.deck).isEmpty)
        #expect(opening(.couplet(poem: poem.path, index: 9)).isEmpty)
    }
}

struct LaunchOptionsTests {
    @Test func readsGameRoutes() {
        for (text, route) in [("games-catalog", LaunchOptions.Route.gamesCatalog), ("daily", .daily), ("jigsaw", .jigsaw),
                              ("jigsaw-result", .jigsawResult), ("round-end", .roundEnd)] {
            #expect(LaunchOptions(["beytRoute": text]).route == route)
        }
    }

    @Test func gameRoutesOpenTheGameOrTheCatalogOnTheGamesTab() {
        #expect(LaunchOptions(["beytRoute": "daily"]).game == .daily)
        #expect(LaunchOptions(["beytRoute": "jigsaw"]).game == .jigsaw(.deck))
        #expect(LaunchOptions(["beytRoute": "jigsaw-result"]).game == .jigsaw(.deck))
        #expect(LaunchOptions(["beytRoute": "round-end"]).game == .jigsaw(.deck))
        #expect(LaunchOptions(["beytRoute": "games-catalog"]).game == nil)
        #expect(LaunchOptions(["beytRoute": "games-catalog"]).gamesPath == [.gamesCatalog])
        #expect(LaunchOptions(["beytRoute": "daily"]).gamesPath.isEmpty)
        #expect(LaunchOptions(["beytRoute": "poem:/hafez/ghazal/sh3"]).game == nil)
    }

    @Test func theResultAndEndRoutesPlayByThemselves() {
        #expect(LaunchOptions(["beytRoute": "jigsaw-result"]).autoplay == .sheet(4))
        #expect(LaunchOptions(["beytRoute": "round-end"]).autoplay == .end)
        #expect(LaunchOptions(["beytRoute": "jigsaw-wrong"]).autoplay == .wrong(checked: false))
        #expect(LaunchOptions(["beytRoute": "jigsaw-wrong", "beytSheet": "answer"]).autoplay == .wrong(checked: true))
        #expect(LaunchOptions(["beytRoute": "jigsaw-wrong"]).game == .jigsaw(.deck))
        #expect(LaunchOptions(["beytRoute": "jigsaw", "beytPlay": "3"]).autoplay == .held(3))
        #expect(LaunchOptions(["beytRoute": "daily", "beytPlay": "1"]).autoplay == .tries(1))
        #expect(LaunchOptions(["beytRoute": "daily"]).autoplay == .none)
        #expect(LaunchOptions(["beytRoute": "daily", "beytPlay": "many"]).autoplay == .none)
    }

    @Test func theOtherSoloGamesHaveRoutesToo() {
        for (text, route, game) in [
            ("poet-game", LaunchOptions.Route.poetGame, GameRoute.quiz(.poet)), ("second", .second, .quiz(.misra(poet: nil))),
            ("book-game", .bookGame, .quiz(.book)), ("match", .match, .match), ("listen", .listen, .quiz(.listen)),
        ] {
            let options = LaunchOptions(["beytRoute": text])
            #expect(options.route == route && options.game == game && options.route?.isGames == true)
        }
        #expect(LaunchOptions(["beytRoute": "poet-game", "beytPlay": "4"]).autoplay == .quiz(answered: 4, sheet: false, stubbed: false))
        #expect(LaunchOptions(["beytRoute": "second", "beytPlay": "2", "beytSheet": "answer"]).autoplay == .quiz(answered: 2, sheet: true, stubbed: false))
        #expect(LaunchOptions(["beytRoute": "listen", "beytStub": "1"]).autoplay == .quiz(answered: 0, sheet: false, stubbed: true))
        #expect(LaunchOptions(["beytRoute": "listen", "beytStub": "1"]).autoplay.stubsRecitations)
        #expect(LaunchOptions(["beytRoute": "match", "beytPlay": "3"]).autoplay == .match(pairs: 3))
        #expect(LaunchOptions(["beytRoute": "match"]).autoplay == .match(pairs: 0))
    }

    @Test func todayCanBeFixed() {
        #expect(LaunchOptions(["beytToday": "2026-11-23"]).today?.key == "2026-11-23")
        #expect(LaunchOptions(["beytToday": "soon"]).today == nil)
        #expect(LaunchOptions([:]).today == nil)
    }

    @MainActor @Test func freshForgetsTheGameStatsToo() {
        #expect(LaunchOptions.savedStateKeys.contains(GameStats.defaultsKey))
    }

    @Test func readsValidValues() {
        let options = LaunchOptions(["beytTab": "games", "beytUnread": "3", "beytRoute": "stickers"])
        #expect(options.tab == .games)
        #expect(options.unread == 3)
        #expect(options.route == .stickers)
    }

    @Test func readsEveryTabName() {
        for tab in Tab.allCases {
            #expect(LaunchOptions(["beytTab": tab.rawValue]).tab == tab)
        }
    }

    @Test func acceptsANumberForUnread() {
        #expect(LaunchOptions(["beytUnread": 5]).unread == 5)
    }

    @Test func ignoresInvalidValues() {
        let options = LaunchOptions(["beytTab": "settings", "beytUnread": "many", "beytRoute": "nowhere"])
        #expect(options.tab == nil)
        #expect(options.unread == nil)
        #expect(options.route == nil)
        #expect(LaunchOptions(["beytUnread": "-4"]).unread == nil)
        #expect(LaunchOptions(["beytTab": 3]).tab == nil)
    }

    @Test func emptyOptionsChangeNothing() {
        let options = LaunchOptions([:])
        #expect(options.tab == nil && options.unread == nil && options.route == nil)
    }

    @Test func readsAPoemRouteWithItsReaderOptions() {
        let options = LaunchOptions([
            "beytRoute": "poem:/hafez/ghazal/sh3", "beytCouplet": "1", "beytMode": "scroll",
            "beytSheet": "text", "beytMeaning": "1", "beytHold": "2",
        ])
        #expect(options.route == .poem("/hafez/ghazal/sh3"))
        let reader = options.reader
        #expect(reader == ReaderRoute(path: "/hafez/ghazal/sh3", couplet: 1, mode: .scroll, textSheet: true, meaning: true, hold: 2))
    }

    @Test func aPoemRouteAloneOpensTheFirstCoupletOneByOne() {
        let reader = LaunchOptions(["beytRoute": "poem:/hafez/ghazal/sh3"]).reader
        #expect(reader == ReaderRoute(path: "/hafez/ghazal/sh3"))
        #expect(reader?.mode == .couplet && reader?.couplet == 0 && reader?.hold == nil)
    }

    @Test func readerOptionsWithoutAPoemOpenNothing() {
        #expect(LaunchOptions(["beytCouplet": "1", "beytMode": "scroll"]).reader == nil)
        #expect(LaunchOptions(["beytRoute": "stickers"]).reader == nil)
    }

    @Test func badPoemRoutesAndReaderValuesAreIgnored() {
        #expect(LaunchOptions(["beytRoute": "poem:"]).route == nil)
        #expect(LaunchOptions(["beytRoute": "poem:hafez"]).route == nil)
        let reader = LaunchOptions(["beytRoute": "poem:/a/b/c", "beytCouplet": "-1", "beytMode": "list", "beytSheet": "x", "beytMeaning": "0", "beytHold": "many"]).reader
        #expect(reader == ReaderRoute(path: "/a/b/c"))
    }

    @Test func readsTheLibraryRoutes() {
        func route(_ text: String) -> LaunchOptions.Route? { LaunchOptions(["beytRoute": text]).route }
        #expect(route("library") == .library)
        #expect(route("poets") == .poets)
        #expect(route("book:/hafez") == .book("/hafez"))
        #expect(route("section:/hafez/ghazal") == .section("/hafez/ghazal"))
        #expect(route("poet:hafez") == .poet("hafez"))
        #expect(route("search:عشق") == .search("عشق"))
        #expect(route("search:a:b") == .search("a:b"))
        #expect(route("search:") == .search(""))  // the search with nothing typed
        #expect(route("mood:love") == .mood("love"))
    }

    @MainActor @Test func theFreshOptionForgetsWhatThePhoneKept() {
        #expect(LaunchOptions(["beytFresh": "1"]).fresh)
        #expect(!LaunchOptions(["beytFresh": "0"]).fresh && !LaunchOptions([:]).fresh)
        let defaults = UserDefaults(suiteName: "yebeyt-tests-\(UUID().uuidString)")!
        for key in LaunchOptions.savedStateKeys + ["other"] { defaults.set("x", forKey: key) }
        LaunchOptions.resetSavedState(in: defaults)
        #expect(LaunchOptions.savedStateKeys.allSatisfy { defaults.object(forKey: $0) == nil })
        #expect(defaults.string(forKey: "other") == "x")
    }

    @Test func badLibraryRoutesAreIgnored() {
        for text in ["book:", "book:hafez", "section:", "poet:", "mood:", "library:x", "poets:1", "shelf"] {
            #expect(LaunchOptions(["beytRoute": text]).route == nil, "\(text)")
        }
    }

    @MainActor @Test func libraryRoutesPushTheirScreensOnExplore() throws {
        let library = try Library(bundle: Fixtures.appBundle)
        func screens(_ text: String) -> [Destination] { LaunchOptions(["beytRoute": text]).destinations(in: library) }
        let hafez = try #require(library.book(path: "/hafez"))
        #expect(screens("library") == [.library])
        #expect(screens("poets") == [.allPoets])
        #expect(screens("poet:hafez") == [.poet("hafez")])
        #expect(screens("book:/hafez") == [.library, .book(hafez.id)])
        #expect(screens("section:/hafez/ghazal") == [.library, .book(hafez.id), .section(book: hafez.id, section: 24)])
        #expect(screens("search:عشق") == [.search("عشق")])
        #expect(screens("mood:love") == [.mood("love")])
        #expect(screens("poet:nobody").isEmpty && screens("mood:nope").isEmpty)
        // A book that isn't there opens «این صفحه پیدا نشد».
        #expect(screens("book:/nobody") == [.book(-1)] && library.book(id: -1) == nil)
        #expect(LaunchOptions(["beytRoute": "stickers"]).destinations(in: library).isEmpty)
        #expect(LaunchOptions([:]).destinations(in: library).isEmpty)
    }

    // MARK: -beytEmpty

    @Test func anEmptyBoardImpliesItsLaunchArgumentsAndKeepsThoseGiven() {
        func implied(_ board: String, _ given: [String: Any] = [:]) -> [String: Any] {
            // `launchArguments` reads the process; the same merge is made here on a given dictionary through the board's own table.
            var values = given
            values["beytEmpty"] = board
            return EmptyBoard.merged(values)
        }
        #expect(implied("EmptySearchNone")["beytRoute"] as? String == "search:\(EmptyBoard.searchText)")
        #expect(implied("EmptySearchStart")["beytRoute"] as? String == "search:")
        #expect(implied("EmptyHomeFriends")["beytSignedIn"] as? String == "1" && implied("EmptyHomeFriends")["beytTab"] as? String == "home")
        #expect(implied("EmptyOffline")["beytRoute"] as? String == "inbox" && implied("EmptyOffline")["beytSignedIn"] as? String == "1")
        #expect(implied("EmptyPoemOffline")["beytRoute"] as? String == "poem:\(EmptyBoard.missingPoem)")
        #expect(implied("EmptyNotFound", ["beytRoute": "library"])["beytRoute"] as? String == "library")  // what is typed wins
        #expect(EmptyBoard.merged(["beytTab": "me"]) as NSDictionary == ["beytTab": "me"] as NSDictionary)  // no board: nothing added
        #expect(EmptyBoard.merged(["beytEmpty": "EmptyNope"])["beytRoute"] == nil)
    }

    @MainActor @Test func everyEmptyBoardOpensItsScreenAndTheLaunchersReadIt() throws {
        let library = try Library(bundle: Fixtures.appBundle)
        for board in EmptyBoard.allCases {
            let values = EmptyBoard.merged(["beytEmpty": board.rawValue])
            let options = LaunchOptions(values)
            #expect(options.empty == board, "\(board)")
            switch board {
            case .homeFriends: #expect(options.tab == .home && AccountLaunchOptions(values).signedIn)
            case .searchStart: #expect(options.destinations(in: library) == [.search("")])
            case .searchNone: #expect(options.destinations(in: library) == [.search(EmptyBoard.searchText)])
            case .libraryNone: #expect(options.destinations(in: library) == [.library] && board.libraryStart == "شاملو")
            case .sectionNone: #expect(options.destinations(in: library).count == 3 && board.sectionStart == "کوسه")
            case .notFound: #expect(options.destinations(in: library) == [.book(-1)])
            case .poemOffline, .readerLoading: #expect(options.reader?.path == EmptyBoard.missingPoem && board.poetrySession != nil)
            case .offline: #expect(MessagesLaunchOptions(values).route == .inbox && AccountLaunchOptions(values).signedIn && board.serverOffline)
            case .dailyDone, .dailyMissing, .gameFailed, .boardNoPoints, .boardNoFriends, .boardNewWeek, .badges, .lobbyNoFriends, .gamesFriends, .challengeGone:
                break  // round B's boards are checked in EmptyStatesBTests
            case .peopleNone, .requests, .friends, .inbox, .inboxGuest, .chatNew, .sharedDivan, .pickerSheet, .divan, .divanNone, .divanOffline, .profileGuest, .inviteNoName:
                break  // round C's boards are checked in EmptyStatesCTests
            }
        }
        #expect(LaunchOptions([:]).empty == nil)
    }

    @Test func onlyTheFeedBoardChangesWhatTheFakeServerAnswers() {
        let feed = EmptyBoard.homeFriends.answer(path: "/v1/feed")?.1 ?? ""
        #expect(feed.contains(#""suggested":true"#) && !feed.contains(#""suggested":false"#))  // nothing of friends or follows, one suggested item
        #expect(EmptyBoard.homeFriends.answer(path: "/v1/me/friends") == nil)
        #expect(EmptyBoard.offline.answer(path: "/v1/feed") == nil)
    }
}
