import Foundation
import Observation

/// The screens of onboarding, in order. The raw value is the name of the `-beytOnboarding` debug launch argument.
enum OnboardingStep: String, CaseIterable, Sendable {
    case welcome, taste, game, account, username, visibility, friends

    /// The place in the bar «سلیقه · اولین بازی · حساب · صفحه‌ت»; the other screens have no bar.
    var barIndex: Int? {
        switch self {
        case .taste: 0
        case .game: 1
        case .account: 2
        case .visibility: 3
        case .welcome, .username, .friends: nil
        }
    }
}

/// Where onboarding is: welcome → taste → a 30-second game → account → username → page (public or private) → friends. «رد شو» goes one
/// step on; the account step ends it. Onboarding is shown on the first launch only, and only once.
@MainActor @Observable
final class OnboardingModel {
    static let doneKey = "onboarding.done"

    /// The screen in front; nil when onboarding is not running.
    private(set) var step: OnboardingStep?
    /// The game was won: the account step shows «آفرین! +۵۰».
    private(set) var gameWon = false
    @ObservationIgnored private let defaults: UserDefaults

    init(start: OnboardingStep?, gameWon: Bool = false, defaults: UserDefaults = .standard) {
        self.step = start
        self.gameWon = gameWon
        self.defaults = defaults
    }

    /// The first screen of a launch: the welcome until onboarding has been finished once.
    static func firstLaunchStep(defaults: UserDefaults = .standard) -> OnboardingStep? {
        defaults.bool(forKey: doneKey) ? nil : .welcome
    }

    var isRunning: Bool { step != nil }

    /// «بزن بریم», «بعدی», «رد شو»: the next screen in line; the account step ends it.
    func next() {
        switch step {
        case .welcome: step = .taste
        case .taste: step = .game
        case .game: step = .account
        case .account, .friends: finish()
        case .username: step = .visibility
        case .visibility: step = .friends
        case nil: break
        }
    }

    /// «از قبل حساب داری؟ وارد شو».
    func signIn() {
        if step == .welcome { step = .account }
    }

    /// The game ended; the account step follows.
    func gameEnded(won: Bool) {
        guard step == .game else { return }
        gameWon = won
        step = .account
    }

    /// Signed in on the account step: a new account picks its username, one that has it is done.
    func signedIn(needsUsername: Bool) {
        guard step == .account else { return }
        defaults.set(true, forKey: Self.doneKey)  // there is an account now: a restart must not sign it out
        if needsUsername { step = .username } else { finish() }
    }

    /// The new account was linked to an older one that has its username and page: onboarding goes on at the friends step.
    func linkedToExistingAccount() {
        guard step == .username else { return }
        step = .friends
    }

    /// «فعلاً بدون حساب», «بریم خونه», «بعداً».
    func finish() {
        if step != nil { StatsCenter.shared.event(.onboardingDone) }
        defaults.set(true, forKey: Self.doneKey)
        step = nil
    }
}
