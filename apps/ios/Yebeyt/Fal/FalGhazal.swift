import Foundation

/// Drawing a fal: which ghazal, and what the result screen shows of it.
enum FalGhazal {
    /// «غزل ۲۵۵» of `/hafez/ghazal/sh255`.
    static func number(ofPath path: String) -> Int? {
        guard let name = path.split(separator: "/").last, name.hasPrefix("sh") else { return nil }
        return Int(name.dropFirst(2))
    }

    /// A random ghazal, or the one with that number (`-beytFalPoem`); nil when there is none.
    static func pick(from poems: [IndexedPoem], fixed: Int?) -> IndexedPoem? {
        guard let fixed else { return poems.randomElement() }
        return poems.first { number(ofPath: $0.path) == fixed }
    }

    /// The 495 ghazals of the main section of the book of Hafez, from the bundled index.
    @MainActor
    static func ghazals(in library: Library) async -> [IndexedPoem] {
        guard let hafez = library.book(path: "/hafez"), let index = try? await library.index(of: hafez) else { return [] }
        return index.poems(in: hafez.mainSection.id)
    }
}

/// What «فال تو» shows: the pink tag, the first couplet on the big card, the next two fading out, the reading
/// (nil hides its card) and whether the ghazal has a recitation (without one «بشنو» is left out).
struct FalResult: Equatable, Sendable {
    let path: String
    let tag: String
    let first: Couplet
    let next: [Couplet]
    let reading: String?
    let canListen: Bool

    /// What «بیشتر» sends: the couplet, where it is from, and the site. No name and no wish.
    var shareText: String {
        "\(first.m1)\n\(first.m2)\n— \(tag)\nyebeyt.com"
    }

    init(path: String, poem: Poem, reading: String?, recitations: Int) {
        self.path = path
        tag = "حافظ · \(ReaderText.shortTitle(poem.title))"
        first = poem.couplets.first ?? Couplet(m1: "", m2: "")
        next = Array(poem.couplets.dropFirst().prefix(2))
        self.reading = reading
        canListen = recitations > 0
    }
}

extension FalResult {
    /// Reads the ghazal (bundled, so no network), its reading, and whether the index says it has a recitation.
    @MainActor
    static func load(path: String, store: PoetryStore, library: Library, readings: FalReadings) async -> FalResult? {
        guard let poem = try? await store.poem(path: path) else { return nil }
        var recitations = 0
        if let hafez = library.book(path: "/hafez"), let index = try? await library.index(of: hafez) {
            recitations = index.poem(path: path)?.recitations ?? 0
        }
        return FalResult(path: path, poem: poem, reading: readings.reading(for: path), recitations: recitations)
    }
}
