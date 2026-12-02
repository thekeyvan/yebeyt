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

    private struct Sent: Equatable {
        var token: String
        var user: String
    }

    private let session: Session
    private let asksSystem: @MainActor () -> Void
    private let stopsSystem: @MainActor () -> Void
    /// The last token the system gave.
    private var token: String?
    /// The (token, user) pair the server has, so it is sent once.
    private var sent: Sent?

    init(
        session: Session,
        asksSystem: @escaping @MainActor () -> Void = { UIApplication.shared.registerForRemoteNotifications() },
        stopsSystem: @escaping @MainActor () -> Void = { UIApplication.shared.unregisterForRemoteNotifications() }
    ) {
        self.session = session
        self.asksSystem = asksSystem
        self.stopsSystem = stopsSystem
    }

    /// Someone is signed in: asks the system for the token (which comes back as `received`; it works whatever the person
    /// answered about notifications, which decides only whether the phone shows them) and sends it.
    func refresh() async {
        guard session.isSignedIn, session.user?.username != nil else { return }
        asksSystem()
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
    /// already deleted (its tokens went with it). When the server cannot be told, the phone gives its token back to the
    /// system instead: Apple then answers 410 for it and the server deletes it. The next sign-in registers again.
    func unregister(tellServer: Bool) async {
        defer { sent = nil }
        guard tellServer, let token else { return }
        let api = session.api
        do {
            try await session.authorized { try await api.unregisterDevice(token: token, authToken: $0) }
        } catch {
            giveTokenBack()
        }
    }

    /// The refresh token was refused and the sign-in is gone with no way to tell the server.
    func signInLost() {
        sent = nil
        giveTokenBack()
    }

    private func giveTokenBack() {
        token = nil
        stopsSystem()
    }
}
