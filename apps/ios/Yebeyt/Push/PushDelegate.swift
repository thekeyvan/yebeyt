import UIKit
import UserNotifications

/// What the app delegate hands to the app: set once at launch by `YebeytApp`.
@MainActor
final class PushCenter {
    static let shared = PushCenter()

    /// A notification was tapped.
    var open: (@MainActor (PushRoute) -> Void)?
    /// The system gave the phone its APNs token.
    var tokenReceived: (@MainActor (Data) -> Void)?
    /// The chat with this person is on screen: a push for it shows no banner.
    var isChatOpen: @MainActor (String) -> Bool = { _ in false }
    /// The game with this id is on screen: a push for it shows no banner.
    var isGameOpen: @MainActor (String) -> Bool = { _ in false }
    /// A tap that came before the app was ready (a cold launch): opened when `open` is set.
    private var waiting: PushRoute?

    func tapped(_ route: PushRoute) {
        if let open { open(route) } else { waiting = route }
    }

    func ready() {
        guard let route = waiting, let open else { return }
        waiting = nil
        open(route)
    }

    /// Whether a notification that arrives while the app is in front shows a banner.
    func shows(_ route: PushRoute?) -> Bool {
        switch route {
        case .chat(let username)?: return !isChatOpen(username)
        case .game(let id, _, nil)?: return !isGameOpen(id)
        default: return true
        }
    }
}

/// Registration for pushes and the taps on them (`@UIApplicationDelegateAdaptor` in `YebeytApp`).
final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Task { @MainActor in PushCenter.shared.tokenReceived?(deviceToken) }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        let route = PushRoute(userInfo: notification.request.content.userInfo)
        let shows = await MainActor.run { PushCenter.shared.shows(route) }
        return shows ? [.banner, .list, .sound, .badge] : [.badge]
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        guard let route = PushRoute(userInfo: response.notification.request.content.userInfo) else { return }
        await MainActor.run { PushCenter.shared.tapped(route) }
    }
}
