import SwiftUI

/// A mood: couplets of the bundled books that contain the mood's words, the most recited first.
struct MoodScreen: View {
    @Environment(PoetryStore.self) private var poetry
    @Environment(Library.self) private var library
    @Environment(CorpusStore.self) private var corpusStore
    @Environment(AppModel.self) private var app
    let mood: Mood
    @State private var entries: [CoupletEntry]?

    private static let limit = 60

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 8) {
                if let entries {
                    if entries.isEmpty { none }
                    ForEach(entries) { CoupletRow(entry: $0) }
                } else if corpusStore.failed {
                    CoupletsFailed { Task { await load() } }
                } else {
                    ProgressView().tint(Tokens.Colors.lapis).frame(maxWidth: .infinity).padding(.top, 40)
                }
            }
            .padding(.horizontal, 18)
            .padding(.top, 6)
            .padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .stickyHeader { ScreenHeader(title: mood.title) }
        .dottedPaper()
        .toolbar(.hidden, for: .navigationBar)
        .task { await load() }
    }

    private var none: some View {
        EmptyState(
            title: "چیزی پیدا نکردیم", message: "برای «\(mood.title)» توی بیت‌ها چیزی نبود. یه چیز دیگه رو بگرد.",
            action: EmptyAction("برو به جستجو") { app.explorePath.append(.search("")) }
        ) {
            EmptyPictures.search()
        }
        .padding(.top, 24)
        .accessibilityIdentifier("nothingFound")
    }

    private func load() async {
        entries = await corpusStore.corpus(poetry: poetry, library: library)?.matching(mood, limit: Self.limit)
    }
}
