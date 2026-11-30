import Foundation

/// «شاید منظورت … بود؟»: the poet name or book title a search that found nothing was probably meant to be.
enum SearchSuggestion {
    /// Edits allowed for a query of five letters or more; a shorter one is allowed one, or nearly anything would match.
    static let maxEdits = 2

    /// The name closest to `query` (normalised, spaces ignored) when it is within the allowed edits of the whole name, of one
    /// of its words, or of its start (a name typed up to a slip); the first of equals. Nil when nothing is close.
    static func closest(to query: String, in names: [String]) -> String? {
        let wanted = squeezed(query)
        guard wanted.count >= 3 else { return nil }
        let allowed = wanted.count < 5 ? 1 : maxEdits
        var best: (name: String, edits: Int)?
        for name in names {
            let edits = candidates(of: name, matching: wanted.count).map { distance(wanted, $0) }.min() ?? .max
            if edits <= allowed, edits < (best?.edits ?? .max) { best = (name, edits) }
        }
        return best?.name
    }

    /// The forms of a name a query is compared with: all of it, each of its words, and its first `length` letters.
    private static func candidates(of name: String, matching length: Int) -> [[Character]] {
        let words = TextNormalizer.normalize(name).split(separator: " ").map(String.init)
        let whole = words.joined()
        var forms = [whole] + words.filter { $0.count >= 3 }
        if whole.count > length { forms.append(String(whole.prefix(length))) }
        return forms.map(Array.init)
    }

    private static func squeezed(_ text: String) -> [Character] {
        Array(TextNormalizer.normalize(text).filter { $0 != " " })
    }

    /// The Levenshtein distance: the fewest inserted, removed or changed letters from one text to the other.
    static func distance(_ a: [Character], _ b: [Character]) -> Int {
        guard !a.isEmpty else { return b.count }
        guard !b.isEmpty else { return a.count }
        var previous = Array(0...b.count)
        for (i, x) in a.enumerated() {
            var row = [i + 1]
            for (j, y) in b.enumerated() {
                row.append(min(previous[j + 1] + 1, row[j] + 1, previous[j] + (x == y ? 0 : 1)))
            }
            previous = row
        }
        return previous[b.count]
    }
}

extension Library {
    /// The poet name or book title a query that found nothing was probably meant to be (poets first).
    func suggestion(for query: String) -> String? {
        SearchSuggestion.closest(to: query, in: poets.map(\.name) + books.map(\.title))
    }
}
