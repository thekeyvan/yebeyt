import Foundation

/// Where a tapped notification goes: the `yb` object the server puts in the payload (`apps/server/src/push.ts`).
enum PushRoute: Equatable, Sendable {
    /// «درخواست‌های دوستی».
    case requests
    /// The chat with this person.
    case chat(username: String)
    /// A game by its id; with `inviter` it is an invitation, which opens in the inviter's chat, where its card has «بزن بریم»
    /// (the game itself is not mine until I join it).
    case game(id: String, kind: String, inviter: String? = nil)

    /// The route in a notification's `userInfo`; nil when it carries none the app knows.
    init?(userInfo: [AnyHashable: Any]) {
        guard let yb = userInfo["yb"] as? [String: Any], let kind = yb["kind"] as? String else { return nil }
        let username = (yb["username"] as? String).flatMap { $0.isEmpty ? nil : $0 }
        switch kind {
        case "requests":
            self = .requests
        case "chat":
            guard let username else { return nil }
            self = .chat(username: username)
        case "game":
            guard let id = yb["gameId"] as? String, !id.isEmpty, let gameKind = yb["gameKind"] as? String, ["mosh", "duel", "fal"].contains(gameKind) else { return nil }
            self = .game(id: id, kind: gameKind, inviter: username)
        default:
            return nil
        }
    }

    /// The debug launch argument `-beytPush requests|chat:<username>|game:<id>`.
    init?(debug text: String) {
        let parts = text.split(separator: ":", maxSplits: 1, omittingEmptySubsequences: false).map(String.init)
        switch (parts[0], parts.count > 1 ? parts[1] : nil) {
        case ("requests", nil): self = .requests
        case ("chat", let username?) where !username.isEmpty: self = .chat(username: username)
        case ("game", let id?) where !id.isEmpty: self = .game(id: id, kind: "mosh")
        default: return nil
        }
    }
}

/// Opens a `PushRoute` over whatever is on screen.
@MainActor
struct PushRouter {
    let app: AppModel
    let messages: MessagesCenter

    func open(_ route: PushRoute) {
        switch route {
        case .requests:
            app.reader = nil
            app.game = nil
            app.select(.messages)
            app.messagesPath = [.friendRequests]
        case .chat(let username), .game(_, _, let username?):
            app.game = nil
            Task { if let line = await messages.openChat(username: username) { app.showToast(line) } }
        case .game(let id, let kind, nil):
            app.reader = nil
            app.startGame {
                switch kind {
                case "duel": app.play(.duel(id))
                case "fal": app.play(.fal(.pair(FalPairStart(gameID: id))))
                default: app.play(.mosh(id))
                }
            }
        }
    }
}
