import Foundation
import Observation

/// «حساب‌های وصل»: the Apple and Google sign-ins of one account, to add or take away.
@MainActor @Observable
final class LinkedAccounts {
    struct Row: Equatable {
        var provider: AuthProvider
        var isLinked: Bool
        /// The address, «مخفی (اپل)» for Apple's relay, «بدون ایمیل» when there is none; nil for a provider not linked.
        var email: String?
    }

    /// Why a sign-in could not be added: it is another account's.
    struct Conflict: Equatable, Identifiable {
        var provider: AuthProvider
        var username: String?
        var id: AuthProvider { provider }
    }

    nonisolated static let title = "حساب‌های وصل"
    nonisolated static let noEmail = "بدون ایمیل"

    /// nil until the list is loaded (or when it could not be).
    private(set) var items: [APIIdentity]?
    var conflict: Conflict?
    private(set) var isBusy = false

    var rows: [Row] {
        [AuthProvider.apple, .google].map { provider in
            let item = items?.first { $0.provider == provider }
            return Row(provider: provider, isLinked: item != nil, email: item.map(Self.emailLine))
        }
    }

    /// Taking one away is allowed only while there are two.
    var canUnlink: Bool { (items?.count ?? 0) >= 2 }

    nonisolated static func emailLine(_ item: APIIdentity) -> String {
        if item.relay { return NewsChoice.hiddenEmail }
        guard let email = item.email, !email.isEmpty else { return noEmail }
        return email
    }

    nonisolated static func name(_ provider: AuthProvider) -> String { provider == .apple ? "اپل" : "گوگل" }

    func load(session: Session) async {
        let api = session.api
        // A reload that fails keeps the list on screen.
        if let fresh = try? await session.authorized({ try await api.identities(token: $0) }) { items = fresh }
    }

    /// Returns the line to show when it failed; nil when it worked, was closed or opened the conflict sheet.
    func link(_ provider: AuthProvider, account: AccountModel) async -> String? {
        isBusy = true
        defer { isBusy = false }
        switch await account.link(provider) {
        case .linked, .switched:
            await load(session: account.session)
            return nil
        case .canceled:
            return nil
        case .inUse(let provider, let username):
            conflict = Conflict(provider: provider, username: username)
            return nil
        case .failed(let message):
            return message
        }
    }

    /// Returns the line to show when it failed; nil when the sign-in is gone.
    func unlink(_ provider: AuthProvider, session: Session) async -> String? {
        guard canUnlink else { return APIError.server(status: 409, code: .lastIdentity, allowedAt: nil).persianMessage }
        isBusy = true
        defer { isBusy = false }
        let api = session.api
        do {
            try await session.authorized { try await api.unlinkIdentity(provider, token: $0) }
            await load(session: session)
            return nil
        } catch let error as APIError {
            return FeedbackLog.shared.shown(error)
        } catch {
            return APIError.badResponse.persianMessage
        }
    }
}

/// The sheet of a 409: whose sign-in it is, and the way out.
enum LinkConflictCopy {
    static let title = "این ورود مال یه حساب دیگه‌ست"
    static let ok = "باشه"

    static func message(provider: AuthProvider, username: String?) -> String {
        let name = LinkedAccounts.name(provider)
        let whose = username.map { "حساب \u{2066}@\($0)\u{2069}" } ?? "یه حساب دیگه"
        return "ورود \(name) الان به \(whose) وصله. اگه می‌خوای اینجا وصلش کنی، اول با اون حساب وارد شو، توی تنظیماتش اون حساب رو پاک کن، بعد از همین‌جا دوباره وصل کن."
    }
}
