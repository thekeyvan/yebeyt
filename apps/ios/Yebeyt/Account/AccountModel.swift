import Foundation
import Observation

/// What needs an account: the first use of it shows the account gate.
enum AccountFeature: String, Sendable {
    case likes, messages, invite, profile, leaderboard, games, follow, fal

    /// Fits «برای … یه حساب لازمه».
    var title: String {
        switch self {
        case .likes: "پسند و بازنشر"
        case .messages: "پیام دادن به دوستات"
        case .invite: "دعوت دوستات"
        case .profile: "همگام کردن دیوان و امتیازهات"
        case .leaderboard: "دیدن رده‌بندی"
        case .games: "مشاعره با دوستات"
        case .follow: "دنبال کردن آدم‌ها و دیدن تازه‌هاشون"
        case .fal: "فال گرفتن با دوستت"
        }
    }
}

/// How a person signs in: with Apple or Google, or with the user name and password of a tester account (App Review and Google Play).
enum SignInMethod: Equatable, Sendable {
    case provider(AuthProvider)
    case demo(username: String, password: String)
}

/// Signing in and what follows it, for the gate and for onboarding: the provider's sheet, the server, the
/// carry-over of guest progress, the display name and username.
@MainActor @Observable
final class AccountModel {
    /// What the account sheet over the current screen shows.
    enum Prompt: Equatable {
        case gate(AccountFeature)
        case username
    }

    enum Outcome: Equatable {
        case signedIn(needsUsername: Bool)
        case canceled
        case failed(String)
    }

    let session: Session
    var prompt: Prompt?
    /// The provider of the sign-in just made, for the chip «با اپل وارد شدی».
    private(set) var provider: AuthProvider?
    /// The name the provider shared (Apple's full name, Google's profile name); only fills the name field.
    private(set) var providerName: String?
    private(set) var isSigningIn = false
    /// Counts the links that took the phone to another account; the root view runs its sign-in work again for each.
    private(set) var signInGeneration = 0
    /// Told `(old id, new id)` when a link switches accounts, so what is kept for the old one (the likes not sent yet) goes to the new.
    @ObservationIgnored var onSwitched: (@MainActor (String, String) -> Void)?
    @ObservationIgnored private let credentials: CredentialSource
    @ObservationIgnored private let stats: GameStats
    /// What was picked in onboarding: sent once an account exists, to suggest people with the same taste.
    @ObservationIgnored private let taste: Taste?
    @ObservationIgnored private var pending: (@MainActor () -> Void)?
    @ObservationIgnored private var isLookingUp = false

    init(session: Session, stats: GameStats, credentials: CredentialSource = SystemCredentialSource(), taste: Taste? = nil) {
        self.session = session
        self.stats = stats
        self.credentials = credentials
        self.taste = taste
    }

    var isSignedIn: Bool { session.isSignedIn }

    #if DEBUG
    /// `-beytSignedIn`: as if the person had just signed in with this provider and it had shared this name.
    func debugSignedIn(provider: AuthProvider, name: String?) {
        self.provider = provider
        providerName = name
    }
    #endif

    /// Runs `action` when there is an account with a username; shows the gate when there is no account, and the
    /// username step when there is an account without one. The action waits and runs when that is done; «بعداً»
    /// drops it. `needed: false` is for what a guest may still do (taking back a like).
    func require(_ feature: AccountFeature, needed: Bool = true, then action: @escaping @MainActor () -> Void) {
        guard needed else { return action() }
        if isSignedIn, session.user == nil {
            // Signed in, but the user is not loaded yet (a launch that has not finished restoring): load it first.
            // Taps while that is going on are ignored: only the first waiting action is kept.
            guard !isLookingUp else { return }
            isLookingUp = true
            Task {
                await session.restore()
                isLookingUp = false
                decide(feature, action)
            }
        } else {
            decide(feature, action)
        }
    }

    private func decide(_ feature: AccountFeature, _ action: @escaping @MainActor () -> Void) {
        if !isSignedIn {
            pending = action
            prompt = .gate(feature)
        } else if let user = session.user, user.username == nil {
            pending = action
            prompt = .username
        } else {
            action()  // an account with a username, or one that could not be looked up (no network): the server decides later
        }
    }

    /// The sheet is done: closes it and lets the waiting action go.
    func finishPrompt() {
        prompt = nil
        let action = pending
        pending = nil
        action?()
    }

    /// «بعداً» or a swipe down: the waiting action is dropped.
    func dismissPrompt() {
        prompt = nil
        pending = nil
    }

    /// The provider's sheet, then the server. Guest progress goes to the account right after.
    func signIn(with provider: AuthProvider) async -> Outcome {
        await signIn(.provider(provider))
    }

    /// Signs in by `method`, then the same steps for all of them: the session, the carry-over of guest progress and the taste.
    func signIn(_ method: SignInMethod) async -> Outcome {
        guard !isSigningIn else { return .canceled }
        isSigningIn = true
        defer { isSigningIn = false }
        do {
            let api = session.api
            let signedIn: APISession
            var provider: AuthProvider?
            var name: String?
            switch method {
            case .provider(let chosen):
                let result = try await credentials.signIn(with: chosen)
                provider = chosen
                name = result.name
                switch result.credential {
                case .apple(let identityToken, let code, let nonce):
                    signedIn = try await api.signInWithApple(identityToken: identityToken, authorizationCode: code, nonce: nonce)
                case .google(let idToken):
                    signedIn = try await api.signInWithGoogle(idToken: idToken)
                }
            case .demo(let username, let password):
                signedIn = try await api.signInDemo(username: username.trimmingCharacters(in: .whitespacesAndNewlines), password: password)
            }
            session.apply(signedIn)
            StatsCenter.shared.event(.signIn)
            self.provider = provider
            providerName = name
            if stats.claim(for: signedIn.user.id) { await carryOverProgress() }  // another account's points are not carried over
            await sendTaste()
            return .signedIn(needsUsername: signedIn.user.username == nil)
        } catch SignInError.canceled {
            return .canceled
        } catch let error as APIError {
            return .failed(FeedbackLog.shared.shown(error))
        } catch {
            return .failed(APIError.badResponse.persianMessage)
        }
    }

    /// What came of «وصل کن».
    enum LinkOutcome: Equatable {
        case linked
        /// The sign-in belonged to another account that has the name and the data; this phone is that account now.
        case switched
        case canceled
        /// 409: the provider's sign-in is another account's (`username` nil when it has none or is not told).
        case inUse(provider: AuthProvider, username: String?)
        case failed(String)
    }

    /// «وصل کن»: the provider's sheet, then `POST /v1/me/identities`. A `switched` answer is taken like a fresh sign-in.
    func link(_ provider: AuthProvider) async -> LinkOutcome {
        guard !isSigningIn else { return .canceled }
        isSigningIn = true
        defer { isSigningIn = false }
        do {
            let result = try await credentials.signIn(with: provider)
            let api = session.api
            let answer = try await session.authorized { try await api.linkIdentity(result.credential, token: $0) }
            if let switched = answer.newSession {
                let old = session.user?.id
                session.apply(switched)
                self.provider = provider
                providerName = nil
                if let old {
                    stats.transfer(from: old, to: switched.user.id)  // the server merged the old account into this one
                    onSwitched?(old, switched.user.id)
                }
                if stats.claim(for: switched.user.id) { await carryOverProgress() }
                await sendTaste()
                signInGeneration += 1
                return .switched
            }
            session.update(user: answer.user)
            return .linked
        } catch SignInError.canceled {
            return .canceled
        } catch APIError.identityInUse(let username) {
            return .inUse(provider: provider, username: username)
        } catch let error as APIError {
            return .failed(FeedbackLog.shared.shown(error))
        } catch {
            return .failed(APIError.badResponse.persianMessage)
        }
    }

    /// The gate's buttons: signs in and then either goes on to the username or lets the action go.
    /// Returns the line to show when it failed.
    func signInFromGate(with provider: AuthProvider) async -> String? {
        await signInFromGate(.provider(provider))
    }

    func signInFromGate(_ method: SignInMethod) async -> String? {
        switch await signIn(method) {
        case .signedIn(let needsUsername):
            if needsUsername { prompt = .username } else { finishPrompt() }
            return nil
        case .canceled: return nil
        case .failed(let message): return message
        }
    }

    /// «همینه»: saves the display name, then the username (the one that can be refused), so a name that fails leaves
    /// nothing half done and a taken username can be fixed and sent again. Returns the line to show when it failed.
    func saveProfile(displayName: String, username: String) async -> String? {
        let name = displayName.trimmingCharacters(in: .whitespacesAndNewlines)
        if let problem = DisplayNameRules.problem(name) { return problem.message }
        do {
            let api = session.api
            if !name.isEmpty, name != session.user?.displayName {
                session.update(user: try await session.authorized { try await api.setDisplayName(name, token: $0) })
            }
            session.update(user: try await session.authorized { try await api.setUsername(username, token: $0) })
            providerName = nil
            return nil
        } catch let error as APIError {
            return FeedbackLog.shared.shown(error)
        } catch {
            return APIError.badResponse.persianMessage
        }
    }

    /// «صفحه‌ی من»: makes the page public or private (onboarding and the privacy screen). Returns the line to show when it failed.
    func setVisibility(_ visibility: ProfileVisibility) async -> String? {
        let api = session.api
        do {
            session.update(user: try await session.authorized { try await api.setVisibility(visibility, token: $0) })
            return nil
        } catch {
            return FeedbackLog.shared.shown(error as? APIError ?? .badResponse)
        }
    }

    /// The taste picked before there was an account goes to the server (a failure is not shown: it only helps suggestions).
    private func sendTaste() async {
        guard let taste, !taste.isEmpty else { return }
        let poets = taste.poets.sorted()
        let moods = taste.moods.map(\.rawValue).sorted()
        let api = session.api
        try? await session.authorized { try await api.setTaste(poets: poets, moods: moods, token: $0) }
    }

    /// Guest progress is merged into the account (the server keeps the larger values, so repeating is harmless).
    /// A failure is not shown: the points stay on the phone.
    private func carryOverProgress() async {
        let payload = ProgressPayload(stats: stats)
        guard !payload.isEmpty else { return }
        let api = session.api
        try? await session.authorized { try await api.putProgress(payload, token: $0) }
    }
}
