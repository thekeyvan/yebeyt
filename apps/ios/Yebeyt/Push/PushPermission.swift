import Observation
import UIKit
import UserNotifications

enum PushStatus: Equatable, Sendable {
    /// The system has not been asked yet.
    case notAsked
    case allowed
    case denied
}

/// The system's side of notifications; tests give their own.
protocol NotificationAuthorizing: Sendable {
    func status() async -> PushStatus
    /// Shows the system's question; true when allowed.
    func request() async -> Bool
}

struct SystemNotificationAuthorizing: NotificationAuthorizing {
    func status() async -> PushStatus {
        switch await UNUserNotificationCenter.current().notificationSettings().authorizationStatus {
        case .notDetermined: .notAsked
        case .denied: .denied
        default: .allowed  // authorized, provisional, ephemeral
        }
    }

    func request() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound])) ?? false
    }
}

/// Whether the person lets us send notifications. The system's question is never the first thing: where it makes sense
/// (`askInContext`: after a friend request, a first message, a game with a friend) our own sheet asks first, once in a while
/// (`PushAskPolicy`). Only a «آره» there leads to the system's question.
@MainActor @Observable
final class PushPermission {
    static let shared = PushPermission()

    /// Where the question came up; the copy is the same for all of them.
    enum Reason: String, Sendable {
        case friendRequest, firstMessage, game
    }

    /// Our own question is on screen (`pushAskSheet()` shows it).
    private(set) var asking: Reason?
    private(set) var status = PushStatus.notAsked

    /// Told when the person allowed notifications, so the phone gets its token and sends it to the server.
    @ObservationIgnored var onAllowed: (@MainActor () -> Void)?
    /// Off for unit tests and UI tests (`-beytFresh`), so no sheet comes up in the middle of a test.
    @ObservationIgnored var isEnabled: Bool
    @ObservationIgnored private let authorizer: any NotificationAuthorizing
    @ObservationIgnored private let policy: PushAskPolicy

    init(authorizer: any NotificationAuthorizing = SystemNotificationAuthorizing(), policy: PushAskPolicy = PushAskPolicy(), isEnabled: Bool = PushPermission.enabledForThisRun) {
        self.authorizer = authorizer
        self.policy = policy
        self.isEnabled = isEnabled
    }

    static var enabledForThisRun: Bool {
        if NSClassFromString("XCTestCase") != nil { return false }
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-beytFresh") { return false }
        #endif
        return true
    }

    /// Reads the system's answer again (the person may have changed it in Settings).
    func refresh() async {
        status = await authorizer.status()
    }

    /// A good moment to ask: asks only when the system has not been asked, the wait since our last question is over and it
    /// was shown fewer than three times.
    @discardableResult
    func askInContext(_ reason: Reason) -> Task<Void, Never>? {
        guard isEnabled, asking == nil else { return nil }
        return Task {
            await refresh()
            guard status == .notAsked, asking == nil, policy.mayAsk() else { return }
            policy.recordAsk()
            asking = reason
        }
    }

    /// «آره»: the system's question.
    func accept() async {
        asking = nil
        await requestFromSystem()
    }

    /// Our question went away, by «الان نه» or any other way.
    func closed() {
        asking = nil
    }

    /// The row in the settings: asks if the system never was, else opens the app's page in Settings.
    func settingsRowTapped() async {
        await refresh()
        if status == .notAsked {
            await requestFromSystem()
        } else if let url = URL(string: UIApplication.openNotificationSettingsURLString) {
            await UIApplication.shared.open(url)
        }
    }

    private func requestFromSystem() async {
        let allowed = await authorizer.request()
        await refresh()
        if allowed { onAllowed?() }
    }

    #if DEBUG
    /// `-beytPushAsk 1`: the question is shown at once, whatever the system and the policy say.
    func debugAsk() {
        asking = .friendRequest
    }
    #endif
}
