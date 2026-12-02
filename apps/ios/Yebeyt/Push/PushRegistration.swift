import UIKit

extension API {
    /// `PUT /v1/me/devices`: this phone's APNs token (hex) is mine from now on.
    func registerDevice(token: String, environment: String, authToken: String) async throws {
        struct Body: Encodable { var token: String; var environment: String }
        try await send("PUT", "/v1/me/devices", body: Body(token: token, environment: environment), token: authToken)
    }

    /// `DELETE /v1/me/devices/<token>`: no more pushes to this phone for me.
    func unregisterDevice(token: String, authToken: String) async throws {
        try await send("DELETE", "/v1/me/devices/\(token)", token: authToken)
    }
}

/// Gets this phone's APNs token and keeps the server told whose it is: sent after allowing notifications, after a
/// sign-in and each time the app comes to the front; taken back before signing out.
@MainActor
final class PushRegistration {
    /// The APNs host the build's tokens belong to: Xcode builds are `sandbox`, TestFlight and the App Store `production`.
    #if DEBUG
    static let environment = "sandbox"
    #else
    static let environment = "production"
    #endif

    static func hex(_ token: Data) -> String {
        token.map { String(format: "%02x", $0) }.joined()
    }

    static let tokenKey = "push.token"
    static let pendingKey = "push.unregister"

    private struct Sent: Equatable {
        var token: String
        var user: String
    }

    private let session: Session
    private let defaults: UserDefaults
    private let asksSystem: @MainActor () -> Void
    /// The last token the system gave, kept so a sign-out that could not reach the server can be finished at the next launch.
    private var token: String? {
        didSet { defaults.set(token, forKey: Self.tokenKey) }
    }
    /// The (token, user) pair the server has, so it is sent once.
    private var sent: Sent?

    init(session: Session, defaults: UserDefaults = .standard, asksSystem: @escaping @MainActor () -> Void = { UIApplication.shared.registerForRemoteNotifications() }) {
        self.session = session
        self.defaults = defaults
        self.asksSystem = asksSystem
        token = defaults.string(forKey: Self.tokenKey)
    }

    /// Someone is signed in: asks the system for the token (which comes back as `received`; it works whatever the person
    /// answered about notifications, which decides only whether the phone shows them), finishes an unregister that did not
    /// go through, and sends the token.
    func refresh() async {
        guard session.isSignedIn, session.user?.username != nil else { return }
        asksSystem()
        await finishPendingUnregister()
        await send()
    }

    /// The system gave the phone its token.
    func received(_ data: Data) async {
        token = Self.hex(data)
        await send()
    }

    private func send() async {
        guard let token, let user = session.user?.id, sent != Sent(token: token, user: user) else { return }
        let api = session.api
        do {
            try await session.authorized { try await api.registerDevice(token: token, environment: Self.environment, authToken: $0) }
            sent = Sent(token: token, user: user)
        } catch {
            // Tried again the next time the app comes to the front.
        }
    }

    /// Before the session goes: this phone stops getting pushes for the account. `tellServer` is false when the account is
    /// already deleted (its tokens went with it). A call that fails is kept and tried again at the next launch.
    func unregister(tellServer: Bool) async {
        defer { sent = nil }
        guard tellServer, let token else { return }
        if !(await delete(token)) { defaults.set(token, forKey: Self.pendingKey) }
    }

    /// The refresh token was refused and the sign-in is gone with no way to tell the server: the next launch (signed in
    /// again) takes the token back.
    func signInLost() {
        sent = nil
        if let token { defaults.set(token, forKey: Self.pendingKey) }
    }

    private func finishPendingUnregister() async {
        guard let pending = defaults.string(forKey: Self.pendingKey) else { return }
        if await delete(pending) { defaults.removeObject(forKey: Self.pendingKey) }
    }

    private func delete(_ token: String) async -> Bool {
        let api = session.api
        do {
            try await session.authorized { try await api.unregisterDevice(token: token, authToken: $0) }
            return true
        } catch {
            return false
        }
    }
}
