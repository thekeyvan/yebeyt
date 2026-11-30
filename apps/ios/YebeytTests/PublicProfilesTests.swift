import Foundation
import Testing
@testable import Yebeyt

// MARK: Contract shapes

struct PublicProfileDecodingTests {
    private func profile(_ extra: String, friendship: String = "none") throws -> PublicProfile {
        let json = #"{"username":"negar","displayName":"نگار","avatar":null,"friendsCount":3,"friendship":"\#(friendship)","isFriend":false,"canMessage":false,"league":null,"weekPoints":null\#(extra)}"#
        return try JSONDecoder().decode(PublicProfile.self, from: Data(json.utf8))
    }

    @Test func theNewFieldsAreRead() throws {
        let page = try profile(#","visibility":"public","following":true,"canFollow":true,"canSeeActivity":true,"badges":["streak7"]"#)
        #expect(page.visibility == .public && page.following && page.canFollow && page.canSeeActivity)
        #expect(page.badges == ["streak7"])
        let lock = try profile(#","visibility":"private","following":false,"canFollow":false,"canSeeActivity":false,"badges":[]"#)
        #expect(lock.visibility == .private && !lock.canSeeActivity && lock.badges.isEmpty)
    }

    @Test func aServerThatDoesNotSendThemShowsOnlyAFriendsPage() throws {
        let stranger = try profile("")
        #expect(stranger.visibility == .private && !stranger.following && !stranger.canFollow && !stranger.canSeeActivity)
        #expect(try profile("", friendship: "friends").canSeeActivity)
    }

    @Test func aFeedItemIsNotSuggestedUnlessTheServerSaysSo() throws {
        let user = #""user":{"username":"kian_k","displayName":"کیان","avatar":null}"#
        let plain = try JSONDecoder().decode(FeedItem.self, from: Data(#"{"type":"like",\#(user),"key":"/a/b#1","at":"2026-11-24T08:00:00.000Z"}"#.utf8))
        let tagged = try JSONDecoder().decode(FeedItem.self, from: Data(#"{"type":"like",\#(user),"key":"/a/b#1","at":"2026-11-24T08:00:00.000Z","suggested":true}"#.utf8))
        #expect(!plain.suggested && tagged.suggested)
    }

    @Test func aSuggestionHasItsReasonAndAUserMayHaveAVisibility() throws {
        let found = try JSONDecoder().decode(PersonSuggestions.self, from: Data(#"{"items":[{"username":"negar","displayName":"نگار","avatar":null,"why":"taste"},{"username":"raha","displayName":null,"avatar":null,"why":"friends"}]}"#.utf8))
        #expect(found.items.map(\.why) == [.taste, .friends])
        #expect(FollowCopy.line(.taste) != FollowCopy.line(.league) && FollowCopy.line(.league) != FollowCopy.line(.friends))
        let user = try JSONDecoder().decode(APIUser.self, from: Data(StubJSON.user(username: "a").replacingOccurrences(of: "}", with: #","visibility":"private"}"#).utf8))
        #expect(user.visibility == .private)
        #expect(try JSONDecoder().decode(APIUser.self, from: Data(StubJSON.user(username: "a").utf8)).visibility == nil)
    }

    @Test func aLineOfSomeonesPageSaysWhatTheyDidAndWhen() {
        let now = ServerTime.date(from: "2026-11-24T12:00:00.000Z")!
        func line(_ type: FeedItem.Kind, date: String? = nil, tries: Int? = nil) -> String {
            FeedText.activityLine(ActivityItem(type: type, key: nil, date: date, tries: tries, at: "2026-11-23T09:00:00.000Z"), now: now)
        }
        #expect(line(.like) == "پسندید · دیروز")
        #expect(line(.repost) == "بازنشر کرد · دیروز")
        #expect(line(.daily, date: "2026-11-24", tries: 2) == "معمای امروز رو با ۲ فرصت حل کرد")
    }

    @Test func theBadgesOfAnotherPageAreTheOnesTheServerSent() {
        #expect(MeBadge.earned(ids: ["streak7", "firstMosh"]).map(\.id) == ["streak7", "firstMosh"])
        #expect(MeBadge.earned(ids: ["streak7"]).allSatisfy { $0.earned })
        #expect(MeBadge.earned(ids: []).isEmpty)
        #expect(MeBadge.earned(ids: ["unknown"]).isEmpty)
    }
}

// MARK: A person's page

private func profilePage(following: Bool = false, canFollow: Bool = true, friendship: String = "none", visibility: String = "public", canSee: Bool = true) -> String {
    #"{"username":"negar","displayName":"نگار","avatar":null,"friendsCount":3,"friendship":"\#(friendship)","isFriend":\#(friendship == "friends"),"canMessage":false,"league":null,"weekPoints":null,"visibility":"\#(visibility)","following":\#(following),"canFollow":\#(canFollow),"canSeeActivity":\#(canSee),"badges":[]}"#
}


@MainActor
struct PersonFollowTests {
    @Test func followingShowsAtOnceAndIsSent() async {
        let env = SignedInStub { request in
            request.method == "GET" ? .json(200, profilePage()) : .json(204, "")
        }
        defer { env.cleanUp() }
        let model = PersonModel(username: "negar", session: env.session)
        await model.load()
        #expect(model.profile?.following == false && model.profile?.canFollow == true)
        await model.setFollowing(true)
        #expect(model.profile?.following == true)
        #expect(env.stub.requests(to: "/v1/follows/negar").map(\.method) == ["POST"])
        await model.setFollowing(false)
        #expect(model.profile?.following == false)
        #expect(env.stub.requests(to: "/v1/follows/negar").map(\.method) == ["POST", "DELETE"])
        await model.setFollowing(false)  // nothing changes: nothing is sent
        #expect(env.stub.requests(to: "/v1/follows/negar").count == 2)
    }

    @Test func aRefusedFollowGoesBackWithAToastAndAPageThatTurnedPrivateIsReadAgain() async {
        let env = SignedInStub { request in
            if request.method == "GET" { return .json(200, profilePage()) }
            return .json(409, #"{"error":"private"}"#)
        }
        defer { env.cleanUp() }
        let model = PersonModel(username: "negar", session: env.session)
        await model.load()
        env.respond { request in
            request.method == "GET" ? .json(200, profilePage(canFollow: false, visibility: "private", canSee: false)) : .json(409, #"{"error":"private"}"#)
        }
        await model.setFollowing(true)
        #expect(model.profile?.following == false)
        #expect(model.toast == FollowCopy.privatePage)
        #expect(model.profile?.canSeeActivity == false && model.profile?.canFollow == false)  // read again: it is the lock card now
    }

    @Test func whatTheyShowComesAPageAtATimeAndAHiddenKindIsSaidSo() async {
        let env = SignedInStub { request in
            if request.path.hasSuffix("/activity") {
                if request.query.contains("kind=daily") { return .json(403, #"{"error":"private"}"#) }
                return request.query.contains("cursor=2")
                    ? .json(200, #"{"items":[{"type":"repost","key":"/hafez/ghazal/sh1#2","at":"2026-11-20T08:00:00.000Z"}],"nextCursor":null}"#)
                    : .json(200, #"{"items":[{"type":"like","key":"/hafez/ghazal/sh3#0","at":"2026-11-23T08:00:00.000Z"}],"nextCursor":"2"}"#)
            }
            return .json(200, profilePage())
        }
        defer { env.cleanUp() }
        let model = PersonModel(username: "negar", session: env.session)
        await model.load()
        await model.loadActivity(.reactions)
        await model.loadActivity(.daily)
        #expect(model.reactions.items.count == 1 && model.reactions.phase == .loaded)
        #expect(model.daily.phase == .hidden && model.daily.items.isEmpty)
        await model.loadMore(.reactions)
        #expect(model.reactions.items.map(\.type) == [.like, .repost] && model.reactions.nextCursor == nil)
        #expect(model.favouritePoetSlugs == ["hafez"])
        await model.loadActivity(.reactions)  // it is there: not asked again
        #expect(env.stub.requests(to: "/v1/users/negar/activity").count == 3)
    }

    @Test func becomingFriendsAsksAgainForWhatWasHidden() async {
        let env = SignedInStub { request in
            if request.path.hasSuffix("/activity") { return .json(403, #"{"error":"private"}"#) }
            if request.path.hasPrefix("/v1/friend-requests") { return .json(200, #"{"friendship":"friends"}"#) }
            return .json(200, profilePage())
        }
        defer { env.cleanUp() }
        let model = PersonModel(username: "negar", session: env.session)
        await model.load()
        await model.loadActivity(.daily)
        #expect(model.daily.phase == .hidden)
        await model.perform(.send)
        #expect(model.daily.phase == .idle)
    }
}

// MARK: Suggestions and the feed

private let suggestionsJSON = #"{"items":[{"username":"negar","displayName":"نگار","avatar":null,"why":"taste"},{"username":"raha","displayName":"رها","avatar":null,"why":"league"}]}"#

private func feedItem(_ n: Int, suggested: Bool) -> String {
    #"{"type":"like","user":{"username":"kian_k","displayName":"کیان","avatar":null},"key":"/a/b#\#(n)","at":"2026-11-24T08:00:0\#(n).000Z","suggested":\#(suggested)}"#
}

@MainActor
struct SuggestionsAndFeedTests {

    @Test func suggestionsComeAndAFollowShowsAtOnce() async {
        let env = SignedInStub { request in request.path == "/v1/people/suggestions" ? .json(200, suggestionsJSON) : .json(204, "") }
        defer { env.cleanUp() }
        let model = SuggestionsModel(session: env.session)
        await model.load()
        #expect(model.entries.map(\.id) == ["negar", "raha"] && model.entries.allSatisfy { !$0.following })
        let line = await model.setFollowing(true, username: "negar")
        #expect(line == nil && model.entries[0].following && !model.entries[1].following)
        #expect(env.stub.requests(to: "/v1/follows/negar").map(\.method) == ["POST"])
        await model.load()  // read again: the one followed stays marked
        #expect(model.entries[0].following)
        _ = await model.setFollowing(false, username: "negar")
        #expect(!model.entries[0].following && env.stub.requests(to: "/v1/follows/negar").map(\.method) == ["POST", "DELETE"])
    }

    @Test func aRefusedFollowGoesBackAndAMissingPersonLeavesTheRow() async {
        let env = SignedInStub { request in
            switch request.path {
            case "/v1/people/suggestions": .json(200, suggestionsJSON)
            case "/v1/follows/negar": .json(409, #"{"error":"private"}"#)
            default: .json(404, #"{"error":"not_found"}"#)
            }
        }
        defer { env.cleanUp() }
        let model = SuggestionsModel(session: env.session)
        await model.load()
        let refused = await model.setFollowing(true, username: "negar")
        #expect(refused == FollowCopy.privatePage && model.entries.first { $0.id == "negar" }?.following == false)
        let gone = await model.setFollowing(true, username: "raha")
        #expect(gone != nil && model.entries.map(\.id) == ["negar"])
    }

    @Test func aGuestAsksForNothing() async {
        let env = SignedInStub(signedIn: false)
        defer { env.cleanUp() }
        let model = SuggestionsModel(session: env.session)
        await model.load()
        #expect(model.entries.isEmpty && !model.loaded && env.stub.requests.isEmpty)
    }

    @Test func theFirstPageAsksForTheFillUpAndNextOnesDoNot() async {
        let real = feedItem(1, suggested: false)
        let env = SignedInStub { request in
            if request.path == "/v1/people/suggestions" { return .json(200, suggestionsJSON) }
            return request.query.contains("cursor=next") ? .json(200, #"{"items":[],"nextCursor":null}"#) : .json(200, #"{"items":[\#(real)],"nextCursor":"next"}"#)
        }
        defer { env.cleanUp() }
        await env.session.restore()
        let nobody = BlockedPeople(session: env.session)
        let feed = FeedModel(session: env.session)
        await feed.refresh()
        await feed.loadMore(hiding: nobody)
        #expect(env.stub.requests(to: "/v1/feed").map(\.query).prefix(2) == ["suggest=1", "cursor=next"])
        #expect(!feed.followsNobody(hiding: nobody))
        #expect(env.stub.requests(to: "/v1/people/suggestions").isEmpty)  // something real is there: no people to offer
    }

    @Test func aFeedOfOnlySuggestedItemsFollowsNobodyAndOffersPeople() async {
        let tagged = feedItem(1, suggested: true)
        let env = SignedInStub { request in
            request.path == "/v1/people/suggestions" ? .json(200, suggestionsJSON) : .json(200, #"{"items":[\#(tagged)],"nextCursor":null}"#)
        }
        defer { env.cleanUp() }
        await env.session.restore()
        let nobody = BlockedPeople(session: env.session)
        let feed = FeedModel(session: env.session)
        #expect(!feed.followsNobody(hiding: nobody))  // not known before the first page
        await feed.refresh()
        #expect(feed.followsNobody(hiding: nobody))
        #expect(feed.entries.first?.item.suggested == true)
        #expect(feed.suggestions.entries.count == 2)
    }

    @Test func anEmptyFeedFollowsNobodyToo() async {
        let env = SignedInStub { request in
            request.path == "/v1/people/suggestions" ? .json(200, suggestionsJSON) : .json(200, #"{"items":[],"nextCursor":null}"#)
        }
        defer { env.cleanUp() }
        await env.session.restore()
        let feed = FeedModel(session: env.session)
        await feed.refresh()
        #expect(feed.followsNobody(hiding: BlockedPeople(session: env.session)) && feed.suggestions.entries.count == 2)
    }
}

// MARK: The page choice

@MainActor
struct PageVisibilityTests {
    @Test func makingThePageChosenIsSentAndKeptOnTheUser() async {
        let env = SignedInStub { request in
            request.path == "/v1/me/visibility"
                ? .json(200, StubJSON.user(username: "niloofar").replacingOccurrences(of: "}", with: #","visibility":"\#(request.json["visibility"] as? String ?? "")"}"#))
                : .json(404, "{}")
        }
        defer { env.cleanUp() }
        await env.session.restore()
        let account = AccountModel(session: env.session, stats: GameStats(defaults: GameFixtures.defaults()))
        #expect(await account.setVisibility(.public) == nil)
        #expect(env.session.user?.visibility == .public)
        #expect(env.stub.requests(to: "/v1/me/visibility").first?.json["visibility"] as? String == "public")
        #expect(await account.setVisibility(.private) == nil)
        #expect(env.session.user?.visibility == .private)
    }

    @Test func aRefusedChoiceSaysSoAndChangesNothing() async {
        let env = SignedInStub { _ in .offline }
        defer { env.cleanUp() }
        await env.session.restore()
        let account = AccountModel(session: env.session, stats: GameStats(defaults: GameFixtures.defaults()))
        let line = await account.setVisibility(.public)
        #expect(line != nil && env.session.user?.visibility != .public)
    }

    @Test func theOneTimeCardIsForAPrivateAccountThatWasNeverAsked() {
        let defaults = GameFixtures.defaults()
        var user = APIUser(id: "u1", username: "a", displayName: nil, usernameChangedAt: nil, createdAt: "2026-11-01T08:00:00.000Z", providers: [.apple])
        #expect(!VisibilityCardSeen.shows(for: user, defaults: defaults))  // a server that does not say
        user.visibility = .private
        #expect(VisibilityCardSeen.shows(for: user, defaults: defaults))
        VisibilityCardSeen.mark(userID: "u1", defaults: defaults)
        #expect(!VisibilityCardSeen.shows(for: user, defaults: defaults))
        user.id = "u2"
        #expect(VisibilityCardSeen.shows(for: user, defaults: defaults))  // another account is asked on its own
        user.visibility = .public
        #expect(!VisibilityCardSeen.shows(for: user, defaults: defaults))
        #expect(!VisibilityCardSeen.shows(for: nil, defaults: defaults))
    }

    @Test func theTasteIsSentToTheServerAsSlugs() async throws {
        let env = SignedInStub { _ in .json(204, "") }
        defer { env.cleanUp() }
        await env.session.restore()
        let api = env.session.api
        try await env.session.authorized { try await api.setTaste(poets: ["hafez", "saadi"], moods: ["love"], token: $0) }
        let put = try #require(env.stub.requests(to: "/v1/me/taste").first)
        #expect(put.method == "PUT" && put.json["poets"] as? [String] == ["hafez", "saadi"] && put.json["moods"] as? [String] == ["love"])
    }

    @Test func tasteKnowsWhenNothingWasPicked() {
        let defaults = GameFixtures.defaults()
        let taste = Taste(defaults: defaults)
        #expect(taste.isEmpty)
        taste.toggle(mood: .love)
        #expect(!taste.isEmpty)
    }
}

@MainActor
struct PublicChoiceShowsActivityTests {
    private func puts(_ env: SignedInStub) -> [StubServer.Request] { env.stub.requests(to: "/v1/me/privacy").filter { $0.method == "PUT" } }

    @Test func aPublicChoiceSendsOneUpdateOfLikesAndDailyToEveryoneAndLeavesTheDivan() async {
        let env = SignedInStub { _ in .json(200, "{}") }
        defer { env.cleanUp() }
        await env.session.restore()
        let store = PrivacyStore(session: env.session, defaults: env.defaults)
        store.showPublicActivity()
        await store.flush()
        let sent = puts(env)
        #expect(sent.count == 1)
        #expect(sent.first?.json as? [String: String] == ["reactionsAudience": "everyone", "dailyAudience": "everyone"])
        #expect(store.settings.keptAudience == .friends && !store.hasUnsentChanges)
    }

    @Test func aFailedSendIsKeptAndRetriedAndAskingAgainSendsNothingNew() async {
        let env = SignedInStub { _ in .offline }
        defer { env.cleanUp() }
        await env.session.restore()
        let store = PrivacyStore(session: env.session, defaults: env.defaults)
        store.showPublicActivity()
        await store.flush()
        #expect(store.hasUnsentChanges)
        env.respond { _ in .json(200, "{}") }
        await store.flush()
        #expect(!store.hasUnsentChanges)
        let before = puts(env).count
        store.showPublicActivity()  // already everyone: no change
        await store.flush()
        #expect(puts(env).count == before)
    }
}
