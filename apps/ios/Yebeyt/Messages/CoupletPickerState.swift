import Foundation

/// What the couplet picker's list says. Nothing is said while something is still loading: «دیوانت هنوز خالیه» comes only
/// after the divan has loaded empty, and «چیزی پیدا نشد» only after a search has finished with no results.
enum CoupletPickerState: Equatable {
    case loading, divanEmpty, notFound, failed, results

    /// - searching: the field has text.
    /// - divanLoaded, divanCount: the divan's own couplets.
    /// - searched: the results on hand are those of the text in the field (the debounce and the search have passed).
    /// - foundCount: how many the finished search found; `corpusFailed`: the books could not be read.
    static func of(searching: Bool, divanLoaded: Bool, divanCount: Int, searched: Bool, foundCount: Int, corpusFailed: Bool) -> Self {
        if !searching {
            if !divanLoaded { return .loading }
            return divanCount == 0 ? .divanEmpty : .results
        }
        if corpusFailed { return .failed }
        if !searched { return .loading }
        return foundCount == 0 ? .notFound : .results
    }
}
