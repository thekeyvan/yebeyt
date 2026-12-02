import Foundation
import Testing
@testable import Yebeyt

private final class FakeAuthorizer: NotificationAuthorizing, @unchecked Sendable {
    private let lock = NSLock()
    private var current: PushStatus
    private let answer: Bool
    private var asked = 0

    init(_ status: PushStatus, answer: Bool = true) {
        current = status
        self.answer = answer
    }

    var requests: Int { lock.withLock { asked } }
    func status() async -> PushStatus { lock.withLock { current } }
    func request() async -> Bool {
        lock.withLock {
            asked += 1
            current = answer ? .allowed : .denied
        }
        return answer
    }
}

private func freshDefaults() -> UserDefaults {
    UserDefaults(suiteName: "push.tests.\(UUID().uuidString)")!
}

struct PushRouteTests {
    @Test func theServersPayloadBecomesARoute() {
        #expect(PushRoute(userInfo: ["yb": ["kind": "requests"]]) == .requests)
        #expect(PushRoute(userInfo: ["yb": ["kind": "chat", "username": "sara"]]) == .chat(username: "sara"))
        #expect(PushRoute(userInfo: ["yb": ["kind": "game", "gameId": "g1", "gameKind": "duel"]]) == .game(id: "g1", kind: "duel"))
        #expect(PushRoute(userInfo: ["yb": ["kind": "game", "gameId": "g1", "gameKind": "fal", "username": "ali"]]) == .game(id: "g1", kind: "fal", inviter: "ali"))
    }

    @Test func aPayloadWithoutAKnownRouteIsNone() {
        #expect(PushRoute(userInfo: [:]) == nil)
        #expect(PushRoute(userInfo: ["yb": ["kind": "chat"]]) == nil)
        #expect(PushRoute(userInfo: ["yb": ["kind": "game", "gameId": "g1", "gameKind": "chess"]]) == nil)
        #expect(PushRoute(userInfo: ["yb": ["kind": "game", "gameKind": "mosh"]]) == nil)
        #expect(PushRoute(userInfo: ["yb": ["kind": "unknown"]]) == nil)
    }

    @Test func theDebugArgumentIsParsed() {
        #expect(PushRoute(debug: "requests") == .requests)
        #expect(PushRoute(debug: "chat:sara.ghazal") == .chat(username: "sara.ghazal"))
        #expect(PushRoute(debug: "game:g1") == .game(id: "g1", kind: "mosh"))
        #expect(PushRoute(debug: "chat:") == nil)
        #expect(PushRoute(debug: "game") == nil)
        #expect(PushRoute(debug: "nope") == nil)
    }

    @MainActor @Test func aBannerIsHeldBackOnlyForTheChatThatIsOpen() {
        let center = PushCenter()
        center.isChatOpen = { $0 == "sara" }
        #expect(!center.shows(.chat(username: "sara")))
        #expect(center.shows(.chat(username: "aryan")))
        #expect(center.shows(.requests))
        #expect(center.shows(nil))
    }

    @MainActor @Test func aTapBeforeTheAppIsReadyWaits() {
        let center = PushCenter()
        let opened = Recorded<PushRoute>()
        center.tapped(.requests)
        center.open = { opened.add($0) }
        #expect(opened.all.isEmpty)
        center.ready()
        center.ready()
        #expect(opened.all == [.requests])
        center.tapped(.chat(username: "sara"))
        #expect(opened.all == [.requests, .chat(username: "sara")])
    }

    @Test func theChatOnScreenIsToldToTheServerAsAFrame() {
        #expect(LiveEvent.chatOpenFrame(conversationId: "c1") == #"{"conversationId":"c1","type":"chat.open"}"#)
        #expect(LiveEvent.chatOpenFrame(conversationId: nil) == #"{"conversationId":null,"type":"chat.open"}"#)
    }
}

@MainActor
struct PushRouterTests {
    private func rig() -> (PushRouter, AppModel, StubServer) {
        let stub = StubServer { request in
            request.path == "/v1/conversations" ? .json(200, #"{"id":"c1","other":\#(MessageJSON.person)}"#) : .json(404, "{}")
        }
        let model = AppModel()
        let center = MessagesCenter(session: signedInSession(stub.api), sockets: FakeLiveSockets())
        center.show = { model.showChat($0) }
        return (PushRouter(app: model, messages: center), model, stub)
    }

    @Test func requestsOpenTheFriendRequestsScreen() {
        let (router, model, _) = rig()
        model.openReader(ReaderRoute(path: "/hafez/ghazal/sh3"))
        router.open(.requests)
        #expect(model.reader == nil)
        #expect(model.selectedTab == .messages)
        #expect(model.messagesPath == [.friendRequests])
    }

    @Test func aChatOpensWithThatPerson() async {
        let (router, model, stub) = rig()
        router.open(.chat(username: "sara"))
        #expect(await eventually { model.messagesPath == [.chat("c1")] })
        #expect(stub.requests(to: "/v1/conversations").first?.json["username"] as? String == "sara")
    }

    @Test func anInvitationOpensTheInvitersChat() async {
        let (router, model, _) = rig()
        router.open(.game(id: "g1", kind: "mosh", inviter: "sara"))
        #expect(await eventually { model.messagesPath == [.chat("c1")] })
        #expect(model.game == nil)
    }

    @Test func aTurnOpensTheGameByItsKind() {
        let (router, model, _) = rig()
        router.open(.game(id: "g1", kind: "mosh"))
        #expect(model.game == .mosh("g1"))
        router.open(.game(id: "g2", kind: "duel"))
        #expect(model.game == .duel("g2"))
        router.open(.game(id: "g3", kind: "fal"))
        #expect(model.game == .fal(.pair(FalPairStart(gameID: "g3"))))
    }
}

@MainActor
struct PushAskTests {
    private func permission(_ status: PushStatus, answer: Bool = true, defaults: UserDefaults = freshDefaults(), now: @escaping () -> Date = Date.init) -> (PushPermission, FakeAuthorizer, PushAskPolicy) {
        let authorizer = FakeAuthorizer(status, answer: answer)
        let policy = PushAskPolicy(defaults: defaults, now: now)
        return (PushPermission(authorizer: authorizer, policy: policy, isEnabled: true), authorizer, policy)
    }

    @Test func theFirstGoodMomentShowsOurQuestionButNotTheSystemsYet() async {
        let (permission, authorizer, policy) = permission(.notAsked)
        await permission.askInContext(.friendRequest)?.value
        #expect(permission.asking == .friendRequest)
        #expect(authorizer.requests == 0)
        #expect(policy.asks == 1)
    }

    @Test func yesAsksTheSystemAndTellsTheApp() async {
        let (permission, authorizer, _) = permission(.notAsked)
        let allowed = Recorded<Bool>()
        permission.onAllowed = { allowed.add(true) }
        await permission.askInContext(.firstMessage)?.value
        await permission.accept()
        #expect(permission.asking == nil)
        #expect(authorizer.requests == 1)
        #expect(permission.status == .allowed)
        #expect(allowed.all == [true])
    }

    @Test func aSystemNoIsNotTold() async {
        let (permission, _, _) = permission(.notAsked, answer: false)
        let allowed = Recorded<Bool>()
        permission.onAllowed = { allowed.add(true) }
        await permission.askInContext(.game)?.value
        await permission.accept()
        #expect(permission.status == .denied)
        #expect(allowed.all.isEmpty)
    }

    @Test func nothingIsAskedOnceTheSystemHasAnswered() async {
        for status in [PushStatus.allowed, .denied] {
            let (permission, _, policy) = permission(status)
            await permission.askInContext(.friendRequest)?.value
            #expect(permission.asking == nil)
            #expect(policy.asks == 0)
        }
    }

    @Test func notNowWaitsAWeekAndNothingComesAfterThreeAsks() async {
        let clock = Recorded<Date>()
        clock.add(Date(timeIntervalSince1970: 1_800_000_000))
        let now: () -> Date = { clock.all.last! }
        let (permission, _, policy) = permission(.notAsked, now: now)
        for round in 1...3 {
            await permission.askInContext(.friendRequest)?.value
            #expect(permission.asking != nil, "ask \(round)")
            permission.closed()  // «الان نه»
            await permission.askInContext(.firstMessage)?.value
            #expect(permission.asking == nil, "the same day")
            clock.add(now().addingTimeInterval(6 * 86_400))
            await permission.askInContext(.firstMessage)?.value
            #expect(permission.asking == nil, "after six days")
            clock.add(now().addingTimeInterval(86_400))
        }
        #expect(policy.asks == 3)
        await permission.askInContext(.game)?.value
        #expect(permission.asking == nil, "a fourth time")
    }

    @Test func aTestRunNeverAsks() async {
        let (permission, _, policy) = permission(.notAsked)
        permission.isEnabled = false
        #expect(permission.askInContext(.friendRequest) == nil)
        #expect(policy.asks == 0)
    }

    @Test func theSettingsRowAsksTheSystemWhenItNeverWasAsked() async {
        let (permission, authorizer, policy) = permission(.notAsked)
        await permission.settingsRowTapped()
        #expect(authorizer.requests == 1)
        #expect(permission.status == .allowed)
        #expect(policy.asks == 0)  // the person came for it: no question of ours first
    }
}

@MainActor
struct PushRegistrationTests {
    private func rig(_ status: PushStatus = .allowed) -> (PushRegistration, Session, StubServer, Recorded<Bool>) {
        let stub = StubServer { _ in .json(204, "") }
        let session = signedInSession(stub.api)
        let permission = PushPermission(authorizer: FakeAuthorizer(status), policy: PushAskPolicy(defaults: freshDefaults()), isEnabled: true)
        let asked = Recorded<Bool>()
        let registration = PushRegistration(session: session, permission: permission, asksSystem: { asked.add(true) })
        return (registration, session, stub, asked)
    }

    @Test func theTokenIsHexAndIsSentOnceWithTheBuildsEnvironment() async {
        let (registration, _, stub, asked) = rig()
        await registration.refresh()
        #expect(asked.all == [true])
        await registration.received(Data([0xAB, 0x01, 0xFF]))
        await registration.received(Data([0xAB, 0x01, 0xFF]))
        let puts = stub.requests(to: "/v1/me/devices")
        #expect(puts.count == 1)
        #expect(puts.first?.method == "PUT")
        #expect(puts.first?.json["token"] as? String == "ab01ff")
        #expect(puts.first?.json["environment"] as? String == PushRegistration.environment)
        #expect(PushRegistration.environment == "sandbox")  // a debug build
    }

    @Test func nothingIsAskedOrSentWithoutPermission() async {
        let (registration, _, stub, asked) = rig(.notAsked)
        await registration.refresh()
        #expect(asked.all.isEmpty)
        #expect(stub.requests(to: "/v1/me/devices").isEmpty)
    }

    @Test func signingOutTakesTheTokenBackBeforeTheSessionGoes() async {
        let (registration, session, stub, _) = rig()
        session.willSignOut = { tellServer in await registration.unregister(tellServer: tellServer) }
        await registration.received(Data([0x0A, 0x0B]))
        await session.signOut()
        #expect(stub.requests.map(\.method) == ["PUT", "DELETE"])
        #expect(stub.requests[1].path == "/v1/me/devices/0a0b")
    }

    @Test func aDeletedAccountHasNobodyToTell() async {
        let (registration, session, stub, _) = rig()
        session.willSignOut = { tellServer in await registration.unregister(tellServer: tellServer) }
        await registration.received(Data([0x0A, 0x0B]))
        await session.signOut(tellServer: false)
        #expect(stub.requests.map(\.method) == ["PUT"])
    }
}
