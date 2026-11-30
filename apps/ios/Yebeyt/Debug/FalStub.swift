#if DEBUG
import Foundation

/// What `-beytSignedIn` answers for the فال دونفره, and the other player's side over the fake live socket. `fal1` is a game
/// with Sara that is on, `fal2` the invitation Aryan sent (it is in `chat:aryan`), and a fal made for a friend or for a link
/// is `new-fal` (the friend joins a second after it is made; a link game waits). The other player holds half a second after
/// I do and keeps holding until I let go; when both have held for two seconds the divan opens (`fal.opened`, and the message
/// of kind `fal` in that chat, live and in the chat's list).
enum FalStub {
    static let gameID = "fal1"
    static let inviteID = "fal2"
    private static let madeID = "new-fal"

    private final class State: @unchecked Sendable {
        private let lock = NSLock()
        private var sink: (@Sendable (String) -> Void)?
        private var with: [String: String] = [:]
        private var started: Set<String> = []
        private var opening: (gameID: String, other: String, path: String)?
        private var touches = 0
        private var otherHolds = false

        func setSink(_ new: (@Sendable (String) -> Void)?) { lock.withLock { sink = new } }
        func send(_ frame: String) { lock.withLock { sink }?(frame) }
        /// A game made here: for a friend, or for a link (no friend).
        func make(_ id: String, with other: String?) { lock.withLock { with[id] = other ?? "" } }
        func isMade(_ id: String) -> Bool { lock.withLock { with[id] != nil } }
        func other(of id: String) -> String? {
            switch id {
            case FalStub.gameID: "sara.ghazal"
            case FalStub.inviteID: "aryan"
            default: lock.withLock { with[id] }.flatMap { $0.isEmpty ? nil : $0 }
            }
        }
        func start(_ id: String) { lock.withLock { _ = started.insert(id) } }
        func isOn(_ id: String) -> Bool { id == FalStub.gameID || lock.withLock { started.contains(id) } }
        var opened: (gameID: String, other: String, path: String)? {
            get { lock.withLock { opening } }
            set { lock.withLock { opening = newValue } }
        }
        /// A touch or a lift of mine: counted, so what waits for an old one can see it is old.
        func nextTouch() -> Int { lock.withLock { touches += 1; return touches } }
        var touchCount: Int { lock.withLock { touches } }
        var otherHolding: Bool {
            get { lock.withLock { otherHolds } }
            set { lock.withLock { otherHolds = newValue } }
        }
    }

    private static let state = State()

    /// The fake socket tells where live frames go.
    static func connect(_ sink: @escaping @Sendable (String) -> Void) { state.setSink(sink) }

    static var opened: (gameID: String, other: String, path: String)? { state.opened }

    // MARK: JSON

    private static func iso(_ seconds: Double) -> String { ServerTime.string(from: Date.now.addingTimeInterval(seconds)) }

    private static func player(_ username: String, seat: Int) -> String {
        let person = MessagesStub.person(username)
        let avatar = username == "niloofar" ? #"{"face":"sand","eyes":"round","hair":"dark","mouth":"smile","accessory":"none","background":"sun"}"# : MessagesStub.avatar(username)
        return #"{"username":"\#(username)","displayName":\#(username == "niloofar" ? "null" : "\"\(person.name)\""),"avatar":\#(avatar),"seat":\#(seat),"score":0}"#
    }

    /// A فال دونفره as the server tells it: waiting with me alone, or on with the other player.
    private static func game(_ id: String) -> String {
        let on = state.isOn(id)
        let other = state.other(of: id) ?? "sara.ghazal"
        let players = on ? [player("niloofar", seat: 0), player(other, seat: 1)] : [player("niloofar", seat: 0)]
        let path = state.opened.flatMap { $0.gameID == id ? #","falPath":"\#($0.path)""# : nil } ?? ""
        return """
        {"id":"\(id)","kind":"fal","turnSeconds":2,"status":"\(on ? "active" : "waiting")","code":"F4L1","createdAt":"\(iso(0))","endedAt":null,"winner":null,"endReason":null,\
        "players":[\(players.joined(separator: ","))],"turn":null,"moves":[],"rounds":[]\(path)}
        """
    }

    private static func frame(_ type: String, _ id: String, _ extra: String = "") -> String {
        #"{"type":"\#(type)","gameId":"\#(id)"\#(extra)}"#
    }

    // MARK: Answering

    private static func isFal(_ id: String) -> Bool { id == gameID || id == inviteID || state.isMade(id) }

    /// nil for a request that is not about a فال دونفره.
    static func answer(method: String, path: String, body: Data) -> (Int, String)? {
        let parts = path.split(separator: "/").map(String.init)  // v1, games, <id>, join
        if (method, path) == ("POST", "/v1/games") {
            let json = (try? JSONSerialization.jsonObject(with: body) as? [String: Any]) ?? [:]
            guard json["kind"] as? String == "fal" else { return nil }
            let friend = json["with"] as? String
            state.make(madeID, with: friend)
            if friend != nil { scheduleJoin(madeID) }
            let invited = friend.map { "\"\($0)\"" } ?? ""
            return (201, #"{"game":\#(game(madeID)),"invited":[\#(invited)],"skipped":[]}"#)
        }
        guard parts.count >= 3, parts[1] == "games", isFal(parts[2]) else { return nil }
        switch (method, parts.count) {
        case ("GET", 3):
            return (200, game(parts[2]))
        case ("POST", 4) where parts[3] == "join":
            state.start(parts[2])
            return (200, game(parts[2]))
        default:
            return nil
        }
    }

    /// A friend joins a game made for them a second after it is made.
    private static func scheduleJoin(_ id: String) {
        Task {
            try? await Task.sleep(for: .seconds(1))
            state.start(id)
            state.send(#"{"type":"game.started","game":\#(game(id))}"#)
        }
    }

    /// A frame the app sent over the fake socket: the other player's side.
    static func answer(frame text: String) {
        guard let object = (try? JSONSerialization.jsonObject(with: Data(text.utf8))) as? [String: Any],
              object["type"] as? String == "fal.hold", let id = object["gameId"] as? String, let holding = object["holding"] as? Bool,
              let other = state.other(of: id) else { return }
        let touch = state.nextTouch()
        if holding {
            Task {
                try? await Task.sleep(for: .seconds(0.5))
                guard state.touchCount == touch else { return }
                state.otherHolding = true
                state.send(frame("fal.hold", id, #","user":"\#(other)","holding":true,"since":"\#(iso(0))""#))
                try? await Task.sleep(for: .seconds(FalHold.duration))
                guard state.touchCount == touch else { return }  // I let go meanwhile
                let path = LaunchOptions.fromProcess.falPath
                state.opened = (id, other, path)
                state.send(frame("fal.opened", id, #","path":"\#(path)""#))
                state.send(#"{"type":"message","message":\#(MessagesStub.falResult(id, "c-\(other)", path: path))}"#)
            }
        } else if state.otherHolding {
            state.send(frame("fal.reset", id))
            Task {
                try? await Task.sleep(for: .seconds(0.15))
                guard state.touchCount == touch else { return }
                state.otherHolding = false
                state.send(frame("fal.hold", id, #","user":"\#(other)","holding":false,"since":"\#(iso(0))""#))
            }
        }
    }
}
#endif
