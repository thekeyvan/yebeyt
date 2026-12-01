import Foundation
import UIKit

/// Where a batch goes. Injected, so tests see what would be sent.
protocol StatsTransport: Sendable {
    func send(_ body: Data) async throws
}

/// The real transport: `POST /v1/stats` on our server, no auth header, no cookies, nothing but the JSON.
struct URLStatsTransport: StatsTransport {
    let baseURL: URL
    let session: URLSession

    init(baseURL: URL = API.configured().baseURL) {
        self.baseURL = baseURL
        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpCookieAcceptPolicy = .never
        configuration.httpShouldSetCookies = false
        configuration.urlCache = nil
        configuration.timeoutIntervalForRequest = 10
        session = URLSession(configuration: configuration)
    }

    func send(_ body: Data) async throws {
        var request = URLRequest(url: baseURL.appending(path: "v1/stats"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "content-type")
        request.httpBody = body
        _ = try await session.data(for: request)
    }
}

/// What a batch says about the phone: the app and system version, phone or tablet, the language. No identifier of the device.
struct StatsContext: Equatable, Sendable {
    var version: String
    var system: String
    var device: String
    var lang: String

    @MainActor static var current: StatsContext {
        StatsContext(
            version: clean(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String),
            system: clean(UIDevice.current.systemVersion),
            device: UIDevice.current.userInterfaceIdiom == .pad ? "tablet" : "phone",
            lang: "fa"
        )
    }

    /// Digits and dots, at most 16 characters, as the server wants.
    static func clean(_ text: String?) -> String {
        let kept = String((text ?? "").filter { $0.isNumber && $0.isASCII || $0 == "." }.prefix(16))
        return kept.isEmpty ? "0" : kept
    }
}

/// The usage stats: which screens are opened and a fixed list of events, never what is on them. Items wait in a small
/// queue (50 at most, the oldest dropped) and go out in a batch at most every 30 seconds and when the app leaves the
/// front. A failure drops the batch: nothing is retried. The device's random id is made new every day, kept in
/// UserDefaults only and never tied to the account. Off in debug builds, in tests and with `-beytFresh`.
@MainActor
final class StatsCenter {
    static let enabledKey = "stats.enabled"
    static let visitorKey = "stats.visitor"
    static let queueLimit = 50
    static let flushInterval: Duration = .seconds(30)

    static let shared = StatsCenter(transport: URLStatsTransport(), allowed: isAllowed())

    private struct Visitor: Codable { var day: String; var id: String }

    private(set) var queue: [StatsItem] = []
    private let transport: any StatsTransport
    private let defaults: UserDefaults
    private let context: () -> StatsContext
    private let now: () -> Date
    private let allowed: Bool
    private let interval: Duration
    private var timer: Task<Void, Never>?

    init(
        transport: any StatsTransport, allowed: Bool, defaults: UserDefaults = .standard, interval: Duration = StatsCenter.flushInterval,
        now: @escaping () -> Date = { .now }, context: @escaping () -> StatsContext = { .current }
    ) {
        self.transport = transport
        self.allowed = allowed
        self.defaults = defaults
        self.interval = interval
        self.now = now
        self.context = context
    }

    /// Never in a debug build, a test process or a `-beytFresh` launch.
    nonisolated static func isAllowed(
        debug: Bool = isDebugBuild, environment: [String: String] = ProcessInfo.processInfo.environment,
        arguments: [String] = ProcessInfo.processInfo.arguments
    ) -> Bool {
        !debug && environment["XCTestConfigurationFilePath"] == nil && !arguments.contains("-beytFresh")
    }

    nonisolated static var isDebugBuild: Bool {
        #if DEBUG
        true
        #else
        false
        #endif
    }

    /// The switch in من ← تنظیمات ← حریم خصوصی. On unless the person turned it off; off drops the queue.
    var isEnabled: Bool {
        get { defaults.object(forKey: Self.enabledKey) as? Bool ?? true }
        set {
            defaults.set(newValue, forKey: Self.enabledKey)
            if !newValue { stop() }
        }
    }

    func view(_ screen: ScreenName) { record(.view(screen)) }

    func event(_ event: StatsEvent) { record(.event(event)) }

    private func record(_ item: StatsItem) {
        guard allowed, isEnabled else { return }
        queue.append(item)
        if queue.count > Self.queueLimit { queue.removeFirst(queue.count - Self.queueLimit) }
        if timer == nil {
            timer = Task { [interval] in
                try? await Task.sleep(for: interval)
                guard !Task.isCancelled else { return }
                await flush()
            }
        }
    }

    /// Sends what waits, now (the app went to the background, or the timer ran out). The batch is gone either way.
    func flush() async {
        timer?.cancel()
        timer = nil
        guard allowed, isEnabled, !queue.isEmpty else { return }
        let items = queue
        queue = []
        guard let body = try? JSONEncoder().encode(Batch(context: context(), visitor: visitor(), items: items)) else { return }
        let transport = transport
        try? await transport.send(body)
    }

    /// The switch went off: nothing waits, and the day's random id is forgotten.
    private func stop() {
        timer?.cancel()
        timer = nil
        queue = []
        defaults.removeObject(forKey: Self.visitorKey)
    }

    /// A random UUID for today, by the device's own date; a new one tomorrow.
    func visitor() -> String {
        let day = Self.dayKey(now())
        if let saved = defaults.data(forKey: Self.visitorKey).flatMap({ try? JSONDecoder().decode(Visitor.self, from: $0) }), saved.day == day { return saved.id }
        let fresh = Visitor(day: day, id: UUID().uuidString.lowercased())
        defaults.set(try? JSONEncoder().encode(fresh), forKey: Self.visitorKey)
        return fresh.id
    }

    private static func dayKey(_ date: Date) -> String {
        let parts = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    /// The body of `POST /v1/stats`: exactly these keys.
    private struct Batch: Encodable {
        let app = "ios"
        let version: String
        let system: String
        let device: String
        let lang: String
        let visitor: String
        let items: [StatsItem]

        init(context: StatsContext, visitor: String, items: [StatsItem]) {
            version = context.version
            system = context.system
            device = context.device
            lang = context.lang
            self.visitor = visitor
            self.items = items
        }
    }
}
