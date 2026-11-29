import Foundation
import Observation

/// Loads the couplet corpus once, the first time a screen needs it (search, a mood, the home couplet).
@MainActor @Observable
final class CorpusStore {
    /// The last try could not read the books (the screens say «بیت‌ها باز نشد» with «دوباره»); a later success clears it.
    private(set) var failed = false
    @ObservationIgnored private var task: Task<CoupletCorpus?, Never>?

    func corpus(poetry: PoetryStore, library: Library) async -> CoupletCorpus? {
        await corpus {
            guard let poems = try? await poetry.bundledPoems() else { return nil }
            var popularity: [String: Int] = [:]
            for row in await library.indexedPoems(coveringAny: poetry.bundledPaths) { popularity[row.path] = row.recitations }
            return await Task.detached { CoupletCorpus(poems: poems, popularity: popularity) }.value
        }
    }

    /// The corpus `load` makes, once; nil (and `failed`) when it could not be made, to be tried again.
    func corpus(load: @escaping () async -> CoupletCorpus?) async -> CoupletCorpus? {
        if let task { return await task.value }
        let task = Task { await load() }
        self.task = task
        let result = await task.value
        if result == nil { self.task = nil }  // a failed load may be tried again
        failed = result == nil
        return result
    }
}
