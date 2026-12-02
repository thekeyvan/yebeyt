import Foundation

/// When our own question before the system's may be shown: never more than `maxAsks` times, and not again for `waitDays`
/// after an «الان نه». Kept in UserDefaults.
struct PushAskPolicy {
    static let maxAsks = 3
    static let waitDays = 7
    static let asksKey = "push.asks"
    static let lastAskKey = "push.lastAsk"

    let defaults: UserDefaults
    let now: () -> Date

    init(defaults: UserDefaults = .standard, now: @escaping () -> Date = Date.init) {
        self.defaults = defaults
        self.now = now
    }

    var asks: Int { defaults.integer(forKey: Self.asksKey) }

    func mayAsk() -> Bool {
        guard asks < Self.maxAsks else { return false }
        guard let last = defaults.object(forKey: Self.lastAskKey) as? Date else { return true }
        return now().timeIntervalSince(last) >= Double(Self.waitDays) * 86_400
    }

    /// Our question was shown: counted, so closing it any way (also by swiping it away) starts the wait.
    func recordAsk() {
        defaults.set(asks + 1, forKey: Self.asksKey)
        defaults.set(now(), forKey: Self.lastAskKey)
    }

    func reset() {
        defaults.removeObject(forKey: Self.asksKey)
        defaults.removeObject(forKey: Self.lastAskKey)
    }
}
