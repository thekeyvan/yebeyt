import Foundation
import SwiftUI

/// «حافظ چی می‌گه؟»: the short reading of each ghazal of Hafez, from `fal.json` (made by tools/ganjoor/fal.py: the curation
/// text when there is one, else Ganjoor's meaning of the first couplet). A ghazal with no entry has no card.
struct FalReadings: Sendable {
    private let entries: [String: String]

    init(entries: [String: String]) {
        self.entries = entries
    }

    init(bundle: Bundle) throws {
        guard let url = bundle.url(forResource: "fal", withExtension: "json") else { throw LibraryError.missingResource("fal") }
        self.init(entries: try JSONDecoder().decode([String: String].self, from: Data(contentsOf: url)))
    }

    var count: Int { entries.count }

    func reading(for path: String) -> String? { entries[path] }

    /// The reading up to its first full stop (the share card has room for one sentence).
    static func firstSentence(_ text: String) -> String {
        let terminators: Set<Character> = [".", "؟", "!", "?"]
        var end = text.startIndex
        for index in text.indices {
            end = text.index(after: index)
            let next = end < text.endIndex ? text[end] : " "
            if terminators.contains(text[index]), next.isWhitespace { break }
        }
        return String(text[..<end])
    }
}

private struct FalReadingsKey: EnvironmentKey {
    static let defaultValue = FalReadings(entries: [:])
}

extension EnvironmentValues {
    /// The readings of the fal; the app sets the bundled ones.
    var falReadings: FalReadings {
        get { self[FalReadingsKey.self] }
        set { self[FalReadingsKey.self] = newValue }
    }
}
