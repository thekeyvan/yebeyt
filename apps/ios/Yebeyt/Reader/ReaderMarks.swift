import Foundation
import Observation

/// The line shown when a couplet is taken out of the divan, with the button that brings it back.
enum DivanCopy {
    static let removed = "از دیوانت برداشته شد"
}

/// What the reader has marked on this phone, per couplet: پسند, بازنشر and نگه دار. Keys look like
/// «/hafez/ghazal/sh3#1» (the poem path and the 0-based couplet index).
///
/// پسند and بازنشر are kept on the phone (JSON in UserDefaults) and, for a signed-in person, on the server
/// (`ReactionsSync`; they go when the person signs out). نگه دار is the divan: each couplet has the time
/// it was kept and the time it was taken out (`DivanItem`), kept as its own JSON, so that it can be merged with
/// the server's divan (`DivanSync`). Couplets kept before the times existed get the time of the first launch
/// that knows about them.
@MainActor @Observable
final class ReaderMarks {
    enum Mark: String, CaseIterable, Codable, Sendable {
        case liked, reposted, kept
    }

    static let defaultsKey = "reader.marks"
    static let divanKey = "reader.divan"

    nonisolated static func key(poemPath: String, couplet: Int) -> String {
        "\(poemPath)#\(couplet)"
    }

    private var marked: [Mark: Set<String>]
    private var divan: [String: DivanItem]
    @ObservationIgnored private let defaults: UserDefaults
    @ObservationIgnored private let now: () -> Date
    /// Called after the person keeps or un-keeps a couplet (not after a merge from the server).
    @ObservationIgnored var keptDidChange: (@MainActor () -> Void)?
    /// Called after the person likes, un-likes, reposts or un-reposts a couplet: the key, the kind and whether it is on now.
    @ObservationIgnored var reactionDidChange: (@MainActor (String, ReactionKind, Bool) -> Void)?

    init(defaults: UserDefaults = .standard, now: @escaping () -> Date = { .now }) {
        self.defaults = defaults
        self.now = now
        var saved = defaults.data(forKey: Self.defaultsKey).flatMap { try? JSONDecoder().decode([Mark: Set<String>].self, from: $0) } ?? [:]
        var items = defaults.data(forKey: Self.divanKey).flatMap { try? JSONDecoder().decode([DivanItem].self, from: $0) } ?? []
        let old = saved.removeValue(forKey: .kept) ?? []
        if !old.isEmpty {
            let stamp = DivanTime.milliseconds(of: now())
            let known = Set(items.map(\.key))
            items += old.subtracting(known).sorted().map { DivanItem(key: $0, keptAt: stamp, removedAt: nil) }
        }
        marked = saved
        divan = Dictionary(items.map { ($0.key, $0) }, uniquingKeysWith: { $0.merged(with: $1) })
        if !old.isEmpty {
            saveMarks()
            saveDivan()
        }
    }

    func contains(_ mark: Mark, poemPath: String, couplet: Int) -> Bool {
        let key = Self.key(poemPath: poemPath, couplet: couplet)
        return mark == .kept ? divan[key]?.isKept == true : marked[mark]?.contains(key) == true
    }

    /// Turns the mark on or off; returns whether it is on now.
    @discardableResult
    func toggle(_ mark: Mark, poemPath: String, couplet: Int) -> Bool {
        let key = Self.key(poemPath: poemPath, couplet: couplet)
        if mark == .kept { return toggleKept(key) }
        var keys = marked[mark] ?? []
        let isOn = keys.insert(key).inserted
        if !isOn { keys.remove(key) }
        marked[mark] = keys
        saveMarks()
        reactionDidChange?(key, mark == .liked ? .like : .repost, isOn)
        return isOn
    }

    /// «نگه دار» in one tap: keeps the couplet, or takes it out of the divan without asking (it is easy to take back):
    /// `offerUndo` is then given the line to show and the way back.
    func toggleKept(poemPath: String, couplet: Int, offerUndo: (String, ToastUndo) -> Void) {
        guard !toggle(.kept, poemPath: poemPath, couplet: couplet) else { return }
        offerUndo(DivanCopy.removed, ToastUndo { [self] in
            // Kept after the removal, so the last change per couplet wins in the sync; one kept again by hand stays as it is.
            if !contains(.kept, poemPath: poemPath, couplet: couplet) { toggle(.kept, poemPath: poemPath, couplet: couplet) }
        })
    }

    func keys(_ mark: Mark) -> Set<String> {
        mark == .kept ? Set(divan.values.filter(\.isKept).map(\.key)) : marked[mark] ?? []
    }

    // MARK: The divan

    /// Every couplet the divan has a record of, the removed ones too, by key.
    var divanItems: [DivanItem] {
        divan.values.sorted { $0.key < $1.key }
    }

    /// The couplets that are kept now, the newest first.
    var keptItems: [DivanItem] {
        divan.values.filter(\.isKept).sorted { ($0.keptAt ?? 0, $1.key) > ($1.keptAt ?? 0, $0.key) }
    }

    /// Merges what the server has (or another source): the later of each time wins.
    func apply(_ items: [DivanItem]) {
        var changed = false
        for item in items {
            let merged = divan[item.key].map { $0.merged(with: item) } ?? item
            if merged != divan[item.key] {
                divan[item.key] = merged
                changed = true
            }
        }
        if changed { saveDivan() }
    }

    /// Forgets the divan and its times (after signing out or deleting the account).
    func clearDivan() {
        divan = [:]
        defaults.removeObject(forKey: Self.divanKey)
    }

    /// Takes what the server has of one kind (likes or reposts): it replaces the phone's, except the couplets in
    /// `unsent`, which were changed here and not sent yet and keep their state on the phone.
    func apply(server keys: Set<String>, as mark: Mark, keeping unsent: Set<String>) {
        guard mark != .kept else { return }
        let local = marked[mark] ?? []
        let merged = keys.subtracting(unsent).union(local.intersection(unsent))
        if merged != local {
            marked[mark] = merged
            saveMarks()
        }
    }

    /// Forgets the likes and reposts (after signing out or deleting the account: they belong to the account).
    func clearLikesAndReposts() {
        marked = [:]
        defaults.removeObject(forKey: Self.defaultsKey)
    }

    private func toggleKept(_ key: String) -> Bool {
        let stamp = DivanTime.milliseconds(of: now())
        var item = divan[key] ?? DivanItem(key: key, keptAt: nil, removedAt: nil)
        let isOn = !item.isKept
        if isOn { item.keptAt = max(stamp, (item.removedAt ?? 0) + 1) } else { item.removedAt = max(stamp, item.keptAt ?? 0) }
        divan[key] = item
        saveDivan()
        keptDidChange?()
        if isOn { StatsCenter.shared.event(.coupletKept) }
        return isOn
    }

    private func saveMarks() {
        if let data = try? JSONEncoder().encode(marked) { defaults.set(data, forKey: Self.defaultsKey) }
    }

    private func saveDivan() {
        if let data = try? JSONEncoder().encode(divanItems) { defaults.set(data, forKey: Self.divanKey) }
    }
}
