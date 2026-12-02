import UserNotifications

/// Joins the pieces of push at launch: the token goes to the server, a tap opens its screen, and signing out first takes
/// the token back.
@MainActor
enum PushWiring {
    static func connect(registration: PushRegistration, session: Session, app: AppModel, messages: MessagesCenter) {
        session.willSignOut = { tellServer in await registration.unregister(tellServer: tellServer) }
        session.signInLost = { registration.signInLost() }
        PushPermission.shared.onAllowed = { Task { await registration.refresh() } }
        let center = PushCenter.shared
        center.tokenReceived = { data in Task { await registration.received(data) } }
        center.isChatOpen = { messages.isChatOpen(username: $0) }
        center.isGameOpen = { isOpen($0, in: app) }
        center.open = { PushRouter(app: app, messages: messages).open($0) }
        center.ready()
    }
}

extension PushWiring {
    /// The game with this id is the one on screen.
    static func isOpen(_ gameID: String, in app: AppModel) -> Bool {
        switch app.game {
        case .mosh(let id), .duel(let id): id == gameID
        case .fal(.pair(let start)): start.gameID == gameID
        default: false
        }
    }
}

extension PushPermission {
    /// The number on the app's icon follows the badge of the پیام‌ها tab (the server sets it with each push).
    func setBadge(_ count: Int) {
        guard status == .allowed else { return }
        Task { try? await UNUserNotificationCenter.current().setBadgeCount(count) }
    }
}
