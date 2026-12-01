import Foundation
import Testing
@testable import Yebeyt

/// The two rings of the فال دونفره: mine follows my finger, theirs follows the socket, and the server opens the divan.
struct FalPairHoldTests {
    private let start = Date(timeIntervalSince1970: 1000)

    @Test func bothRingsFillOnTheirOwnFingers() {
        var pair = FalPairHold()
        let told = pair.press(at: start)
        #expect(told)
        pair.theirHold(true, at: start + 0.5)
        pair.advance(to: start + 1)
        #expect(abs(pair.mine.progress - 0.5) < 0.001)
        #expect(abs(pair.theirs.progress - 0.25) < 0.001)
        #expect(pair.isActive && pair.fingerDown && pair.theirHolding)
        pair.advance(to: start + 2.5)
        #expect(pair.mine.progress == 1 && pair.theirs.progress == 1)  // full, and waiting for the server
        #expect(!pair.isOpened)
    }

    @Test func aTouchIsToldToTheServerOncePerPress() {
        var pair = FalPairHold()
        let first = pair.press(at: start)
        let moving = pair.press(at: start + 0.1)  // the same touch moving
        let lifted = pair.release(at: start + 0.5)
        let again = pair.release(at: start + 0.6)
        let next = pair.press(at: start + 1)
        #expect(first && !moving && lifted && !again && next)
    }

    @Test func lettingGoDrainsMyRingAndAFullOneEmptiesAtOnce() {
        var pair = FalPairHold()
        pair.press(at: start)
        pair.advance(to: start + 1)
        pair.release(at: start + 1)
        #expect(pair.mine.isActive && pair.mine.progress > 0.4)  // it drains
        pair.advance(to: start + 1 + FalHold.drainDuration)
        #expect(pair.mine.progress == 0 && !pair.isActive)

        pair.press(at: start + 5)
        pair.advance(to: start + 8)  // full: waiting for the other finger
        #expect(pair.mine.isDone)
        pair.release(at: start + 8)
        #expect(pair.mine.progress == 0 && !pair.mine.isDone)  // nothing to drain
    }

    @Test func theOtherLettingGoDrainsTheirRingToo() {
        var pair = FalPairHold()
        pair.theirHold(true, at: start)
        pair.advance(to: start + 1)
        pair.theirHold(false, at: start + 1)
        #expect(!pair.theirHolding && pair.theirs.isActive)
        pair.advance(to: start + 1 + FalHold.drainDuration)
        #expect(pair.theirs.progress == 0)
    }

    @Test func aResetEmptiesBothAndAFingerStillDownStartsAgain() {
        var pair = FalPairHold()
        pair.press(at: start)
        pair.theirHold(true, at: start)
        pair.advance(to: start + 1.5)
        // They let go: both reset, mine is still down.
        pair.theirHold(false, at: start + 1.5)
        pair.reset(at: start + 1.5)
        #expect(pair.theirs.progress == 0 && !pair.theirHolding)
        #expect(pair.mine.progress == 0 && pair.fingerDown)
        pair.advance(to: start + 2.5)
        #expect(abs(pair.mine.progress - 0.5) < 0.001)  // from nothing again
    }

    @Test func myLettingGoResetsTheOtherRingTooAndTheirFingerStartsAgain() {
        var pair = FalPairHold()
        pair.press(at: start)
        pair.theirHold(true, at: start)
        pair.advance(to: start + 1)
        pair.release(at: start + 1)
        pair.reset(at: start + 1)  // the server's word to both
        #expect(pair.mine.progress == 0 && !pair.fingerDown)
        #expect(pair.theirs.progress == 0 && pair.theirHolding)  // their finger is still down: their ring starts over
        pair.advance(to: start + 1.5)
        #expect(abs(pair.theirs.progress - 0.25) < 0.001)
    }

    @Test func theServerOpeningEndsItWithFullRingsAndTheGhazal() {
        var pair = FalPairHold()
        pair.press(at: start)
        pair.theirHold(true, at: start)
        pair.advance(to: start + 2)
        pair.open(path: "/hafez/ghazal/sh255")
        #expect(pair.isOpened && pair.path == "/hafez/ghazal/sh255")
        #expect(pair.mine.progress == 1 && pair.theirs.progress == 1 && pair.pulse == 3)
        let again = pair.press(at: start + 3)  // nothing more to hold
        #expect(!again)
        pair.reset(at: start + 3)  // a late reset changes nothing
        #expect(pair.mine.progress == 1)
        pair.open(path: "/hafez/ghazal/sh1")
        #expect(pair.path == "/hafez/ghazal/sh255")  // told once
    }

    @Test func theHapticOfAFullRingWaitsForTheServer() {
        var pair = FalPairHold()
        #expect(pair.pulse == 0)
        pair.press(at: start)
        #expect(pair.pulse == 1)
        pair.advance(to: start + 1)
        #expect(pair.pulse == 2)
        pair.advance(to: start + 2.5)
        #expect(pair.mine.isDone && pair.pulse == 2)  // success only when it opens
    }

    @Test func theLinesUnderTheFacesFollowTheFingers() {
        var pair = FalPairHold()
        #expect(pair.myLine(other: "سارا") == "نگه دار…" && pair.theirLine == "هنوز نگه نداشته")
        pair.theirHold(true, at: start)
        #expect(pair.theirLine == "نگه داشته، منتظر توئه")
        pair.press(at: start)
        #expect(pair.myLine(other: "سارا") == "نگه داشتی" && pair.theirLine == "نگه داشته")
        pair.theirHold(false, at: start)
        #expect(pair.myLine(other: "سارا") == "نگه داشتی، منتظر سارا")
    }

    @MainActor @Test func theHistoryTakesTheOpenedGhazalOnTheDay() throws {
        let history = FalHistory(defaults: try #require(UserDefaults(suiteName: "fal-pair-\(UUID().uuidString)")))
        var pair = FalPairHold()
        pair.open(path: "/hafez/ghazal/sh255")
        history.add(path: pair.path ?? "", on: TehranDay(number: 20_000))
        #expect(history.entries.map(\.path) == ["/hafez/ghazal/sh255"] && history.entries.first?.day == TehranDay(number: 20_000))
    }
}

/// The games of this phone, for the فال دونفره: making it, the events and the frames of my finger.
@MainActor
struct FriendGamesFalTests {
    private func rig(_ handler: @escaping @Sendable (StubServer.Request) -> StubServer.Response = { _ in .json(404, #"{"error":"not_found"}"#) }) -> (games: FriendGames, stub: StubServer, now: Clock) {
        let stub = StubServer(handler)
        let clock = Clock()
        let games = FriendGames(session: signedInSession(stub.api), now: { clock.date })
        return (games, stub, clock)
    }

    final class Clock: @unchecked Sendable {
        var date = Date(timeIntervalSince1970: 1000)
    }

    private nonisolated func fal(status: String = "active", path: String? = nil) -> String {
        let extra = path.map { #","falPath":"\#($0)""# } ?? ""
        return """
        {"id":"f1","kind":"fal","turnSeconds":2,"status":"\(status)","code":"F4L1","createdAt":"2026-11-24T09:00:00.000Z","endedAt":null,"winner":null,"endReason":null,\
        "players":[\(GameJSON.player("sara.ghazal", name: "سارا", seat: 0)),\(GameJSON.player("niloofar", seat: 1))],"turn":null,"moves":[],"rounds":[]\(extra)}
        """
    }

    private nonisolated func created(_ game: String) -> String { #"{"game":\#(game),"invited":["sara.ghazal"],"skipped":[]}"# }

    @Test func aFalGameWithAFriendIsMadeWithTheirUsername() async throws {
        let (games, stub, _) = rig { _ in .json(201, created(fal(status: "waiting"))) }
        let game = try await games.createFal(with: "sara.ghazal")
        #expect(game.kind == .fal && game.status == .waiting && game.turnSeconds == 2)
        let request = try #require(stub.requests.first)
        #expect(request.method == "POST" && request.path == "/v1/games")
        #expect(request.json["kind"] as? String == "fal" && request.json["with"] as? String == "sara.ghazal" && request.json["invite"] == nil)
        #expect(games.mineIDs.isEmpty && !games.hasOpenGame)  // not a game of the بازی tab
    }

    @Test func aLinkGameHasNoFriend() async throws {
        let (games, stub, _) = rig { _ in .json(201, created(fal(status: "waiting"))) }
        _ = try await games.createFal(with: nil)
        #expect(stub.requests.first?.json["with"] == nil)
    }

    @Test func theFalEventsMoveTheRings() async {
        let (games, _, clock) = rig { _ in .json(200, fal()) }
        await games.load("f1")
        games.handle(.falHold(gameId: "f1", username: "sara.ghazal", holding: true))
        #expect(games.fal("f1").theirHolding)
        games.handle(.falHold(gameId: "f1", username: "niloofar", holding: true))  // my own finger is not told back
        #expect(games.fal("f1").theirHolding && !games.fal("f1").fingerDown)
        clock.date += 1
        games.advanceFal("f1")
        #expect(abs(games.fal("f1").theirs.progress - 0.5) < 0.001)
        games.handle(.falReset(gameId: "f1"))
        #expect(games.fal("f1").theirs.progress == 0 && games.fal("f1").theirHolding)
    }

    @Test func opensOnFalOpenedAndTheGameKeepsItsGhazal() async {
        let (games, _, _) = rig { _ in .json(200, fal()) }
        await games.load("f1")
        games.handle(.falOpened(gameId: "f1", path: "/hafez/ghazal/sh255"))
        #expect(games.fal("f1").path == "/hafez/ghazal/sh255")
        #expect(games.game("f1")?.falPath == "/hafez/ghazal/sh255" && games.game("f1")?.status == .done)
    }

    @Test func aGameReadAfterItOpenedOpensTheRings() async {
        let (games, _, _) = rig { _ in .json(200, fal(status: "done", path: "/hafez/ghazal/sh7")) }
        await games.load("f1")
        #expect(games.fal("f1").path == "/hafez/ghazal/sh7")
    }

    @Test func myFingerIsSentAsFalHoldFrames() async throws {
        let (games, _, _) = rig { _ in .json(200, fal()) }
        let sent = Recorded<String>()
        games.sendLive = { sent.add($0); return true }
        await games.load("f1")
        await games.holdFal("f1", holding: true)?.value
        await games.holdFal("f1", holding: true)?.value  // the same touch: nothing more
        #expect(games.fal("f1").fingerDown)
        await games.holdFal("f1", holding: false)?.value
        #expect(!games.fal("f1").fingerDown)
        let frames = try sent.all.map { try #require(JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String: Any]) }
        #expect(frames.map { $0["type"] as? String } == ["fal.hold", "fal.hold"])
        #expect(frames.map { $0["holding"] as? Bool } == [true, false] && frames.allSatisfy { $0["gameId"] as? String == "f1" })
    }

    @Test func aPressThatCouldNotBeSentIsTakenBackAndToasted() async {
        let (games, _, _) = rig { _ in .json(200, fal()) }
        let toasts = Recorded<String>()
        games.toast = { toasts.add($0) }
        games.sendLive = { _ in false }  // the socket is not open
        await games.load("f1")
        await games.holdFal("f1", holding: true)?.value
        #expect(!games.fal("f1").fingerDown && games.fal("f1").mine.progress == 0)
        #expect(toasts.all == [PlayCopy.holdNotSent])
    }

    @Test func aReconnectClearsBothRingsAndBothFingers() async {
        let (games, _, clock) = rig { _ in .json(200, fal()) }
        games.sendLive = { _ in true }
        await games.load("f1")
        await games.holdFal("f1", holding: true)?.value
        games.handle(.falHold(gameId: "f1", username: "sara.ghazal", holding: true))
        clock.date += 1
        games.advanceFal("f1")
        await games.reconnected()
        let state = games.fal("f1")
        #expect(!state.fingerDown && !state.theirHolding && state.mine.progress == 0 && state.theirs.progress == 0)
        await games.holdFal("f1", holding: true)?.value  // the next touch is not ignored
        #expect(games.fal("f1").fingerDown)
    }

    @Test func aReconnectLeavesAnOpenedFalAlone() async {
        let (games, _, _) = rig { _ in .json(200, fal(status: "done", path: "/hafez/ghazal/sh7")) }
        await games.load("f1")
        await games.reconnected()
        #expect(games.fal("f1").path == "/hafez/ghazal/sh7")
    }

    @Test func leavingTheFrontLiftsMyFingerAndTellsTheServer() async throws {
        let (games, _, _) = rig { _ in .json(200, fal()) }
        let sent = Recorded<String>()
        games.sendLive = { sent.add($0); return true }
        await games.load("f1")
        await games.holdFal("f1", holding: true)?.value
        games.appLeftFront()
        try await Task.sleep(for: .milliseconds(50))
        #expect(!games.fal("f1").fingerDown)
        #expect(sent.all.last == LiveEvent.falHoldFrame(gameId: "f1", holding: false))
        let before = sent.all.count
        games.appLeftFront()  // nothing is held: nothing is sent
        try await Task.sleep(for: .milliseconds(50))
        #expect(sent.all.count == before)
    }

    @Test func aNotFriendsRefusalHasItsOwnLine() {
        #expect(PlayCopy.gameError(.server(status: 403, code: .notFriends, allowedAt: nil)) == "فقط با دوستات می‌شه فال گرفت")
    }
}

/// The friends of `FalFriend`.
@MainActor
struct FalFriendModelTests {
    private func person(_ username: String, _ name: String, canPlay: Bool = true) -> String {
        #"{"username":"\#(username)","displayName":"\#(name)","avatar":null,"canPlay":\#(canPlay)}"#
    }

    private func model(_ people: [String]) -> FalFriendModel {
        let stub = StubServer { _ in .json(200, #"{"items":[\#(people.joined(separator: ","))],"nextCursor":null}"#) }
        return FalFriendModel(session: signedInSession(stub.api))
    }

    @Test func onlyFriendsWhoCanPlayAreOffered() async {
        let friends = model([person("yebeyt", "یه بیت", canPlay: false), person("sara.ghazal", "سارا"), person("kian_k", "کیان")])
        await friends.load()
        #expect(friends.phase == .loaded && friends.people.map(\.username) == ["sara.ghazal", "kian_k"])
    }

    @Test func theSearchFiltersByNameAndUsernameAndOneIsChosen() async {
        let friends = model([person("sara.ghazal", "سارا"), person("kian_k", "کیان")])
        await friends.load()
        friends.query = "کیا"
        #expect(friends.visible.map(\.username) == ["kian_k"])
        friends.query = "sara"
        #expect(friends.visible.map(\.username) == ["sara.ghazal"])
        friends.query = ""
        friends.toggle("kian_k")
        #expect(friends.chosen?.username == "kian_k")
        friends.toggle("sara.ghazal")
        #expect(friends.chosen?.username == "sara.ghazal")  // one at a time
        friends.toggle("sara.ghazal")
        #expect(friends.chosen == nil)
    }

    @Test func aFailureSaysSo() async {
        let stub = StubServer { _ in .offline }
        let friends = FalFriendModel(session: signedInSession(stub.api))
        await friends.load()
        if case .failed = friends.phase { #expect(friends.failedOffline) } else { Issue.record("not failed") }
    }
}

/// The فال دونفره in the messages.
@MainActor
struct FalMessageTests {
    private func message(_ payload: String, fromMe: Bool = false) throws -> ChatMessage {
        try MessageJSON.decoded(MessageJSON.message(id: "m1", kind: "fal", fromMe: fromMe, payload: payload))
    }

    @Test func theResultAndTheInvitationAreDecoded() throws {
        let result = try message(#"{"event":"fal","gameId":"g1","path":"/hafez/ghazal/sh255"}"#)
        #expect(result.kind == .fal && result.payload?.event == "fal" && result.payload?.path == "/hafez/ghazal/sh255" && result.payload?.gameId == "g1")
        let invite = try message(#"{"event":"fal_invite","gameId":"g1","code":"F4L1"}"#)
        #expect(invite.kind == .fal && invite.payload?.code == "F4L1")
    }

    @Test func aFalMessageIsNeverUnread() throws {
        #expect(try !message(#"{"event":"fal","gameId":"g1","path":"/hafez/ghazal/sh255"}"#).countsAsUnread)
        #expect(try !message(#"{"event":"fal_invite","gameId":"g1","code":"F4L1"}"#).countsAsUnread)  // sent by the other person, still not unread
        let text = try MessageJSON.decoded(MessageJSON.message(id: "m2", text: "سلام"))
        #expect(text.countsAsUnread)
    }

    @Test func onlyTheTwoEventsAreShownInAChat() throws {
        #expect(try ChatModel.isShown(message(#"{"event":"fal","gameId":"g1","path":"/hafez/ghazal/sh255"}"#)))
        #expect(try ChatModel.isShown(message(#"{"event":"fal_invite","gameId":"g1","code":"F4L1"}"#)))
        #expect(try !ChatModel.isShown(message(#"{"event":"fal_something_new"}"#)))
    }

    @Test func theInboxHasALineForEach() {
        func line(_ event: String?, fromMe: Bool = false) -> String {
            InboxModel.preview(ConversationLast(kind: .fal, at: MessageClock.now, fromMe: fromMe, event: event))
        }
        #expect(line("fal") == "فال دونفره")
        #expect(line("fal_invite") == "دعوتت کرد به فال دونفره")
        #expect(line("fal_invite", fromMe: true) == "تو: به فال دونفره دعوتش کردی")
        #expect(line("something_new") == "")
    }

    @Test func theLiveFramesAreDecoded() {
        #expect(LiveEvent.decode(#"{"type":"fal.hold","gameId":"g1","user":"sara.ghazal","holding":true,"since":"2026-11-24T09:40:00.000Z"}"#) == .falHold(gameId: "g1", username: "sara.ghazal", holding: true))
        #expect(LiveEvent.decode(#"{"type":"fal.reset","gameId":"g1"}"#) == .falReset(gameId: "g1"))
        #expect(LiveEvent.decode(#"{"type":"fal.opened","gameId":"g1","path":"/hafez/ghazal/sh255"}"#) == .falOpened(gameId: "g1", path: "/hafez/ghazal/sh255"))
        #expect(LiveEvent.decode(#"{"type":"fal.opened","gameId":"g1"}"#) == .other("fal.opened"))  // not as the contract says
    }

    @Test func theFrameOfMyFingerIsAsTheServerWantsIt() throws {
        let frame = LiveEvent.falHoldFrame(gameId: "g1", holding: true)
        let json = try #require(JSONSerialization.jsonObject(with: Data(frame.utf8)) as? [String: Any])
        #expect(json["type"] as? String == "fal.hold" && json["gameId"] as? String == "g1" && json["holding"] as? Bool == true)
    }

    @Test func aGameOfTheFalKindIsDecodedWithItsGhazal() throws {
        let json = """
        {"id":"f1","kind":"fal","turnSeconds":2,"status":"done","code":"F4L1","createdAt":"2026-11-24T09:00:00.000Z","endedAt":null,"winner":null,"endReason":"finished",\
        "players":[\(GameJSON.player("sara.ghazal", seat: 0)),\(GameJSON.player("niloofar", seat: 1))],"turn":null,"falPath":"/hafez/ghazal/sh255"}
        """
        let game = try GameJSON.decoded(json)
        #expect(game.kind == .fal && game.falPath == "/hafez/ghazal/sh255" && game.status == .done)
    }
}
