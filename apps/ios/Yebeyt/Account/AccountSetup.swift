import Foundation

/// The accounts side of the app, built once at launch: the session, the sign-in flow, the poet pictures, the
/// taste and onboarding. Debug launch arguments (`AccountLaunchOptions`) shape it for screenshots and tests.
@MainActor
struct AccountSetup {
    let session: Session
    let account: AccountModel
    let pictures: PoetPictures
    let taste: Taste
    let onboarding: OnboardingModel

    init(stats: GameStats, defaults: UserDefaults = .standard) {
        let session: Session
        let start: OnboardingStep?
        #if DEBUG
        let options = AccountLaunchOptions.fromProcess
        if options.fresh { Self.forgetEverything(in: defaults) }
        let api = options.makeAPI()
        var fake = options.empty?.withoutUsername == true ? AccountLaunchOptions.debugUser.withoutUsername : AccountLaunchOptions.debugUser
        fake.visibility = options.visibility
        session = options.signedIn ? Session(api: api, store: KeychainStore(), fake: fake) : Session(api: api)
        start = options.onboarding
        #else
        let api = API.configured()
        start = OnboardingModel.firstLaunchStep(defaults: defaults)
        Self.forgetStaleSession(start: start)
        session = Session(api: api)
        #endif
        self.session = session
        taste = Taste(defaults: defaults)
        #if DEBUG
        account = AccountModel(session: session, stats: stats, credentials: options.signedIn ? DebugCredentials() : SystemCredentialSource(), taste: taste)
        #else
        account = AccountModel(session: session, stats: stats, taste: taste)
        #endif
        pictures = PoetPictures(api: session.api)
        #if DEBUG
        onboarding = OnboardingModel(start: start, gameWon: start == .account, defaults: defaults)  // the account screen as drawn: after a win
        #else
        onboarding = OnboardingModel(start: start, defaults: defaults)
        #endif
        #if DEBUG
        if options.signedIn { account.debugSignedIn(provider: .apple, name: "نیلوفر") }
        if let gate = options.gate, !session.isSignedIn { account.prompt = .gate(gate) }
        #endif
    }

    /// The Keychain outlives the app: on a first launch a token left by an earlier install must not sign the new one in.
    static func forgetStaleSession(start: OnboardingStep?, keychain: KeychainStore = KeychainStore()) {
        if start != nil { keychain.delete() }
    }

    #if DEBUG
    /// `-beytFresh 1`: signed out, nothing picked, onboarding not done.
    static func forgetEverything(in defaults: UserDefaults) {
        [Taste.poetsKey, Taste.moodsKey, OnboardingModel.doneKey].forEach(defaults.removeObject(forKey:))
        KeychainStore().delete()
    }
    #endif
}
