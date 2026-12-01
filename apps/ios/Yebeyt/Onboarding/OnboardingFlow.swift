import SwiftUI

/// The onboarding screens, one at a time, in front of everything else.
struct OnboardingFlow: View {
    @Environment(OnboardingModel.self) private var onboarding
    @Environment(AccountModel.self) private var account

    var body: some View {
        Group {
            switch onboarding.step {
            case .welcome: OnbWelcomeView()
            case .taste: OnbTasteView()
            case .game: OnbGameView()
            case .account: OnbAccountView()
            case .username: UsernameStep(account: account, onSaved: { onboarding.next() }, onSwitched: { onboarding.linkedToExistingAccount() })
            case .visibility: OnbVisibilityView()
            case .friends: OnbFriendsView()
            case nil: EmptyView()
            }
        }
        .id(onboarding.step)
        .motionTransition { Motion.menu($0) }
        .animation(Motion.bouncy, value: onboarding.step)
    }
}
