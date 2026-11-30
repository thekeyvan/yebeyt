import Foundation

/// A couplet loaded for a card (a feed item, a line of someone's page): its text, its poet and the poem's short title.
struct ShownCouplet {
    var couplet: Couplet
    var poet: String
    var title: String

    /// The couplet of `route`; nil while its poem has not come to the phone.
    @MainActor static func load(_ route: ReaderRoute, poetry: PoetryStore, library: Library) async -> ShownCouplet? {
        guard let poem = try? await poetry.poem(path: route.path), poem.couplets.indices.contains(route.couplet) else { return nil }
        let slug = route.path.split(separator: "/").first.map(String.init) ?? ""
        return ShownCouplet(couplet: poem.couplets[route.couplet], poet: library.poet(slug: slug)?.name ?? "", title: ReaderText.shortTitle(poem.title))
    }

    /// «حافظ · دیوان حافظ», for a couplet whose poem has not come.
    @MainActor static func placeholderSource(_ route: ReaderRoute, library: Library) -> String {
        let slug = route.path.split(separator: "/").first.map(String.init) ?? ""
        return [library.poet(slug: slug)?.name, library.book(containing: route.path)?.title].compactMap { $0 }.joined(separator: " · ")
    }
}
