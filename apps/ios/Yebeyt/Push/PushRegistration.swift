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

    private let session: Session
    private let permission: PushPermission
    private let asksSystem: @MainActor () -> Void
    private var token: String?
    /// The user the server has this token for, so it is sent once.
    private var sentFor: String?

    init(session: Session, permission: PushPermission = .shared, asksSystem: @escaping @MainActor () -> Void = { UIApplication.shared.registerForRemoteNotifications() }) {
        self.session = session
        self.permission = permission
        self.asksSystem = asksSystem
    }

    /// Notifications are allowed and someone is signed in: asks the system for the token (which comes back as `received`),
    /// and sends one we already have.
    func refresh() async {
        guard session.isSignedIn, session.user?.username != nil else { return }
        await permission.refresh()
        guard permission.status == .allowed else { return }
        asksSystem()
        await send()
    }

    /// The system gave the phone its token.
    func received(_ data: Data) async {
        token = Self.hex(data)
        await send()
    }

    private func send() async {
        guard let token, let user = session.user?.id, sentFor != user else { return }
        let api = session.api
        do {
            try await session.authorized { try await api.registerDevice(token: token, environment: Self.environment, authToken: $0) }
            sentFor = user
        } catch {
            // Tried again the next time the app comes to the front.
        }
    }

    /// Before the session goes: this phone stops getting pushes for the account. `tellServer` is false when the account is
    /// already deleted (its tokens went with it).
    func unregister(tellServer: Bool) async {
        defer { sentFor = nil }
        guard tellServer, let token else { return }
        let api = session.api
        try? await session.authorized { try await api.unregisterDevice(token: token, authToken: $0) }
    }
}
