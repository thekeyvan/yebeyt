import Foundation
import Observation

/// One fal: the Tehran day it was taken and the ghazal it gave. The wish is never typed, so it is never stored.
struct FalEntry: Codable, Hashable, Identifiable, Sendable {
    let day: TehranDay
    let path: String

    var id: String { "\(day.number) \(path)" }
}

/// «فال‌های من»: the past fals, newest first, kept on this phone only (UserDefaults, like the games' stats). It is not
/// synced and it is not the account's, so signing out leaves it; `-beytFresh 1` forgets it.
@MainActor @Observable
final class FalHistory {
    static let defaultsKey = "fal.history"
    /// How many past fals are kept: the newest.
    static let limit = 100

    private(set) var entries: [FalEntry]
    @ObservationIgnored private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        entries = defaults.data(forKey: Self.defaultsKey).flatMap { try? JSONDecoder().decode([FalEntry].self, from: $0) } ?? []
    }

    /// A fal was taken: it goes first. The same ghazal again on the same day is one entry.
    func add(path: String, on day: TehranDay) {
        entries.removeAll { $0.day == day && $0.path == path }
        entries.insert(FalEntry(day: day, path: path), at: 0)
        entries = Array(entries.prefix(Self.limit))
        save()
    }

    #if DEBUG
    /// `-beytSeedFals <n>`: `count` past fals on different days ending today, for screenshots.
    func seed(count: Int, paths: [String], today: TehranDay) {
        guard !paths.isEmpty else { return }
        entries = (0..<count).map { FalEntry(day: TehranDay(number: today.number - $0 * 2), path: paths[$0 % paths.count]) }
        save()
    }
    #endif

    private func save() {
        defaults.set(try? JSONEncoder().encode(entries), forKey: Self.defaultsKey)
    }
}
