import SwiftUI
import UIKit

struct RootView: View {
    @Bindable var model: AppModel
    @Environment(GameStats.self) private var stats
    @Environment(Session.self) private var session
    @Environment(AccountModel.self) private var account
    @Environment(DivanSync.self) private var divanSync
    @Environment(ReactionsSync.self) private var reactionsSync
    @Environment(ScoreSync.self) private var scoreSync
    @Environment(MyStats.self) private var myStats
    @Environment(PrivacyStore.self) private var privacy
    @Environment(AvatarStore.self) private var avatar
    @Environment(FeedbackCenter.self) private var feedback
    @Environment(MessagesCenter.self) private var messages
    @Environment(FriendGames.self) private var friendGames
    @Environment(TextSettingsStore.self) private var text
    @Environment(\.scenePhase) private var scenePhase
    @State private var keyboardUp = false
    /// A game is all the way up: it has covered the tab bar, which can leave.
    @State private var gameCovers = false

    var body: some View {
        ZStack(alignment: .bottom) {
            Group {
                TabPage(model: model, reserve: keyboardUp || !model.showsTabBar ? 0 : TabBar.footprint)
                // The bar would ride up on top of the keyboard, so it is hidden while the keyboard is up.
                // The privacy, avatar and invite screens are drawn without it on their boards.
                if !keyboardUp, model.showsTabBar, !gameCovers {
                    TabBar(model: model)
                }
                if let held = model.hold { holdMenu(held) }
            }
            // The tabs stay as they are underneath while the game rises over them; once it is up they are out of reach.
            .accessibilityHidden(model.game != nil)
            .allowsHitTesting(model.game == nil)
            CoverLayer(item: model.game, backdrop: Tokens.Colors.paper, covers: $gameCovers) { GameHost(route: $0) }
        }
        .accessibilityHidden(model.reader != nil)
        .messageToast($model.toast, undo: model.toastUndo, serial: model.toastSerial, bottom: 110)
        // The bar sits 18pt above the screen edge, as on the board; the pages reserve its height.
        .ignoresSafeArea(.container, edges: .bottom)
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in keyboardUp = true }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in keyboardUp = false }
        // The Tehran day turns for the games while the app is open, when it comes back, or when the clock is changed.
        .task {
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(stats.secondsUntilNextDay + 1))
                stats.refreshToday()
            }
        }
        .onChange(of: scenePhase) { _, phase in
            // ReplayKit stops by itself in the background: keep what was recorded and bring the form back.
            if phase == .background {
                Task { await feedback.stopRecording() }
                Task { await StatsCenter.shared.flush() }
            }
            if phase == .active {
                stats.refreshToday()
                Task {
                    await divanSync.syncNow()
                    await reactionsSync.syncNow()
                    await privacy.flush()
                    await scoreSync.flush()
                    await myStats.refresh()
                }
            }
        }
        // The divan, the likes and reposts, unsent privacy changes and unsent scores sync when the app starts signed in and right
        // after a sign-in; the avatar is matched with the server's once the user is known.
        .task(id: SignInKey(isSignedIn: session.isSignedIn, generation: account.signInGeneration)) {
            await divanSync.syncNow()
            await reactionsSync.syncNow()
            await privacy.flush()
            await scoreSync.flush()
            await myStats.refresh()
        }
        .task(id: session.user?.id) { await avatar.reconcile(with: session.user) }
        // The live socket is open while the app is in front and someone is signed in; signing out forgets the chats.
        // The socket needs a username (without one the server closes it with 4403).
        .task(id: session.isSignedIn && session.user?.username != nil && scenePhase != .background) {
            let active = session.isSignedIn && session.user?.username != nil && scenePhase != .background
            messages.setActive(active)
            if active { await messages.refreshUnread() }
        }
        // A link that switched accounts: the old account's chats and games go, and the live socket opens again for the new one.
        .onChange(of: account.signInGeneration) {
            friendGames.reset()
            messages.accountSwitched(active: session.user?.username != nil && scenePhase != .background)
        }
        .onChange(of: session.isSignedIn) { _, signedIn in
            if !signedIn {
                messages.reset()
                friendGames.reset()
                model.signedOut()
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.significantTimeChangeNotification)) { _ in stats.refreshToday() }
        .onChange(of: model.currentScreen, initial: true) { _, screen in
            FeedbackLog.shared.visit(screen)
            StatsCenter.shared.view(screen)
        }
        .accountPrompt()
        .pushAskSheet()
        .leaveGameQuestion(model)
        .sheet(item: $model.share) { ShareSheet(text: $0.text).presentationDetents([.medium, .large]) }
        .sharedDivanSheet(item: $model.sharedTarget) { model.showToast($0) }
        // The reader is drawn over everything, not as a system cover, so that it can rise like a bottom sheet, like the game.
        .overlay { reader }
    }

    private var reader: some View {
        CoverLayer(item: model.reader, backdrop: text.settings.theme.background) { route in
            ReaderView(
                route: route, close: { model.closeReader() },
                playWithPoem: { model.playWithPoem(route.path) },
                playWithCouplet: { model.playWithCouplet(poem: route.path, index: $0) },
                openPoet: { model.openPoet(slug: $0) }
            )
            .accessibilityElement(children: .contain)
            .accessibilityAddTraits(.isModal)
            .accessibilityAction(.escape) { model.closeReader() }
            .accessibilityIdentifier("readerCover")
        }
    }

    /// A long press on a couplet outside the reader (the divan): the same menu as in the reader.
    private func holdMenu(_ held: HeldCouplet) -> some View {
        HoldMenu(
            held: held, dismiss: { withAnimation(Motion.bouncy) { model.hold = nil } },
            share: { model.share = ReaderModel.Share(text: held.shareText) },
            openCouplet: { withMeaning in model.openReader(ReaderRoute(path: held.path, couplet: held.index, meaning: withMeaning)) },
            playWithCouplet: { index in
                model.startGame {
                    model.hold = nil
                    model.playWithCouplet(poem: held.path, index: index)
                }
            },
            addToSharedDivan: {
                model.hold = nil
                model.sharedTarget = SharedDivanTarget(key: held.id, person: held.sharedWith)
            },
            offerUndo: { model.showToast($0, undo: $1) },
            removeFromSharedDivan: { removal in
                model.hold = nil
                model.sharedRemoval = removal
            }
        )
        .motionTransition { Motion.menu($0, anchor: HoldMenu.origin) }
    }
}

/// What the sign-in work of the root view runs again for: signing in or out, and a link that switched accounts.
private struct SignInKey: Equatable {
    var isSignedIn: Bool
    var generation: Int
}
