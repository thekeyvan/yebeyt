#if DEBUG
import Foundation
import os

/// Debug launch arguments of the accounts slice, for simulator screenshots and UI tests:
/// `-beytOnboarding welcome|taste|game|account|username|visibility|friends` starts onboarding at that screen (`account` as after
/// a won game, with «آفرین! +۵۰»; without the argument a
/// debug launch skips onboarding; a release build shows it on the first launch), `-beytGate likes|messages` opens
/// the account gate over the first screen, `-beytSignedIn 1` is a fake sign-in whose server is answered on the
/// phone (no network), `-beytAPI <url>` points the app at another server, and `-beytFresh 1` also signs out and
/// forgets the taste and the onboarding flag, `-beytSyncFails 1` makes the fake server refuse the divan, and
/// `-beytVisibility public|private` is the fake account's page (public without it; `private` shows the one-time card on the من tab).
struct AccountLaunchOptions {
    let onboarding: OnboardingStep?
    let gate: AccountFeature?
    let signedIn: Bool
    let api: String?
    let fresh: Bool
    /// `-beytSyncFails 1`: the fake server refuses the divan, so the sign-out warning can be shown.
    let syncFails: Bool
    /// `-beytFeedback …` or `-beytFeedbackFails …`: the fake server also takes feedback reports and their files.
    let feedbackStub: Bool
    /// `-beytPlayStub 1`: the fake server answers without a fake sign-in (a guest opens a challenge).
    let playStub: Bool
    /// `-beytFeedbackFails offline|rate`: sending a report fails as if the phone were offline or the server said 429.
    let feedbackFails: String?
    /// `-beytEmpty <BoardName>`: the fake server answers as that board needs.
    let empty: EmptyBoard?
    /// `-beytVisibility public|private`: the page of the fake signed-in person.
    let visibility: ProfileVisibility

    init(_ values: [String: Any]) {
        onboarding = (values["beytOnboarding"] as? String).flatMap(OnboardingStep.init(rawValue:))
        gate = (values["beytGate"] as? String).flatMap(AccountFeature.init(rawValue:))
        signedIn = Self.flag(values["beytSignedIn"])
        api = values["beytAPI"] as? String
        fresh = Self.flag(values["beytFresh"])
        syncFails = Self.flag(values["beytSyncFails"])
        feedbackFails = (values["beytFeedbackFails"] as? String).flatMap { ["offline", "rate"].contains($0) ? $0 : nil }
        feedbackStub = values["beytFeedback"] != nil || feedbackFails != nil
        playStub = Self.flag(values["beytPlayStub"])
        empty = EmptyBoard(values)
        visibility = (values["beytVisibility"] as? String).flatMap(ProfileVisibility.init(rawValue:)) ?? .public
    }

    private static func flag(_ value: Any?) -> Bool {
        (value as? Int) == 1 || (value as? String) == "1"
    }

    static var fromProcess: AccountLaunchOptions {
        AccountLaunchOptions(EmptyBoard.launchArguments)
    }

    /// The signed-in user of `-beytSignedIn 1`.
    static let debugUser = APIUser(
        id: "00000000-0000-0000-0000-000000000001", username: "niloofar", displayName: nil,
        usernameChangedAt: nil, createdAt: "2026-11-23T08:00:00.000Z", providers: [.apple],
        email: "niloofar@example.com", newsOptIn: false, visibility: .public
    )

    /// The client: the real server, `-beytAPI`, or with `-beytSignedIn` a stand-in on the phone.
    func makeAPI() -> API {
        if signedIn || feedbackStub || playStub {
            DebugBackend.failsSync = syncFails
            DebugBackend.feedbackFails = feedbackFails
            DebugBackend.empty = empty
            DebugBackend.visibility.withLock { $0 = visibility }
            let configuration = URLSessionConfiguration.ephemeral
            configuration.protocolClasses = [DebugBackend.self]
            return API.configured(override: api, session: URLSession(configuration: configuration))
        }
        return API.configured(override: api)
    }
}

extension APIUser {
    /// The same person before choosing a username (`EmptyInviteNoName`).
    var withoutUsername: APIUser {
        var user = self
        user.username = nil
        return user
    }
}

/// The server as `-beytSignedIn` sees it: every name is free, three names are suggested, saves succeed, the divan
/// is empty, the privacy settings are the defaults, deleting the account works, and no poet has a picture. Friends,
/// scores, reactions, the leaderboard and the feed are in `DebugFriendsBackend`.
final class DebugBackend: URLProtocol, @unchecked Sendable {
    /// Set once at launch (`-beytSyncFails`), before any request.
    nonisolated(unsafe) static var failsSync = false
    /// Set once at launch (`-beytFeedbackFails`), before any request.
    nonisolated(unsafe) static var feedbackFails: String?
    /// Set once at launch (`-beytEmpty`), before any request.
    nonisolated(unsafe) static var empty: EmptyBoard?

    /// The fake person's page (`-beytVisibility`, then `PUT /v1/me/visibility`).
    static let visibility = OSAllocatedUnfairLock(initialState: ProfileVisibility.public)

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        let path = request.url?.path ?? ""
        if Self.empty?.serverOffline == true {
            client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet))
            return
        }
        if path.hasPrefix("/v1/feedback"), Self.feedbackFails == "offline" {
            client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet))
            return
        }
        let (status, body): (Int, String) = switch (request.httpMethod ?? "GET", path) {
        case (_, "/v1/feedback") where Self.feedbackFails == "rate": (429, #"{"error":"rate_limited"}"#)
        case ("POST", "/v1/feedback"): (201, #"{"id":"00000000-0000-0000-0000-0000000000f1","uploadToken":"debug-upload-token"}"#)
        case ("PUT", _) where path.hasPrefix("/v1/feedback/"): (204, "")
        case (_, "/v1/usernames/check"): (200, #"{"available":true}"#)
        case (_, "/v1/usernames/suggestions"): (200, #"{"suggestions":["niloofar.sh","niloo_ghazal","niloofar1403"]}"#)
        case ("PUT", "/v1/me/username"), ("PUT", "/v1/me/profile"): (200, Self.userJSON)
        case ("PUT", "/v1/me/progress"): (200, #"{"points":0,"streakDays":0,"streakLastDate":null,"bestByGame":{}}"#)
        case (_, "/v1/me/divan") where Self.failsSync: (503, #"{"error":"unavailable"}"#)
        case (_, "/v1/me/divan"): (200, #"{"items":[]}"#)
        case (_, "/v1/me/privacy"): (200, Self.privacy(request.httpMethod == "PUT" ? Self.bodyOf(request) : nil))
        case ("PUT", "/v1/me/avatar"): (200, Self.userJSON)
        case ("PUT", "/v1/me/visibility"): (200, Self.setVisibility(Self.bodyOf(request)))
        case ("PUT", "/v1/me/taste"): (204, "")
        case ("PUT", "/v1/me/news"): (200, Self.setNews(Self.bodyOf(request)))
        case ("DELETE", "/v1/me"): (204, "")
        case (_, "/v1/poets/pictures"): (200, "[]")
        default:
            Self.empty?.answer(method: request.httpMethod ?? "GET", path: path)
                ?? Self.messagesAnswer(request)
                ?? Self.playAnswer(request)
                ?? DebugContactsBackend.answer(method: request.httpMethod ?? "GET", path: path, body: Self.bodyOf(request))
                ?? DebugFriendsBackend.answer(method: request.httpMethod ?? "GET", path: path, query: request.url?.query ?? "")
                ?? (404, #"{"error":"not_found"}"#)
        }
        let response = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: ["Content-Type": "application/json"])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(body.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }

    /// The privacy settings, kept for the run as JSON: `PUT /v1/me/privacy` changes the fields it carries.
    private static let privacyState = OSAllocatedUnfairLock(initialState: Data(
        #"{"keptAudience":"friends","dailyAudience":"friends","reactionsAudience":"friends","findableByEmail":true,"showOnline":true,"inGlobalLeaderboard":false,"messagesFrom":"friends","gameInvitesFrom":"all","allowReposts":true}"#.utf8
    ))

    private static func privacy(_ patch: Data?) -> String {
        let data = privacyState.withLock { state -> Data in
            let fields = (patch.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }) ?? [:]
            var settings = (try? JSONSerialization.jsonObject(with: state) as? [String: Any]) ?? [:]
            settings.merge(fields) { _, new in new }
            settings["keptVisibility"] = settings["keptAudience"] as? String == "me" ? "me" : "friends"  // the older fields, as the server also answers
            settings["dailyVisibility"] = settings["dailyAudience"] as? String == "me" ? "me" : "friends"
            state = (try? JSONSerialization.data(withJSONObject: settings)) ?? state
            return state
        }
        return String(decoding: data, as: UTF8.self)
    }

    /// The news choice, kept for the run (`PUT /v1/me/news`), so a reopened screen still has it.
    private static let newsOptInLock = OSAllocatedUnfairLock(initialState: false)

    private static var userJSON: String {
        #"{"id":"00000000-0000-0000-0000-000000000001","username":"niloofar","displayName":null,"usernameChangedAt":null,"createdAt":"2026-11-23T08:00:00.000Z","providers":["apple"],"email":"niloofar@example.com","visibility":"\#(visibility.withLock { $0 }.rawValue)","newsOptIn":\#(newsOptInLock.withLock { $0 })}"#
    }

    private static func setVisibility(_ body: Data) -> String {
        if let value = (try? JSONSerialization.jsonObject(with: body) as? [String: Any])?["visibility"] as? String, let new = ProfileVisibility(rawValue: value) {
            visibility.withLock { $0 = new }
        }
        return userJSON
    }

    private static func setNews(_ body: Data) -> String {
        if let optIn = (try? JSONSerialization.jsonObject(with: body) as? [String: Any])?["optIn"] as? Bool {
            newsOptInLock.withLock { $0 = optIn }
        }
        return userJSON
    }
}

extension DebugBackend {
    /// The answer for a games or challenges request, nil when the request is about something else.
    static func playAnswer(_ request: URLRequest) -> (Int, String)? {
        let method = request.httpMethod ?? "GET", path = request.url?.path ?? "", body = bodyOf(request)
        return FalStub.answer(method: method, path: path, body: body)
            ?? PlayStub.answer(method: method, path: path, body: body, hasToken: request.value(forHTTPHeaderField: "Authorization") != nil)
    }
}
#endif
