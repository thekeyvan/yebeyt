import SwiftUI

/// «فال حافظ» over the tabs, as one cover like a game: the intro and its ring, the result, the card to share and the list
/// of past fals. The whole ghazal is the reader, opened over this cover (`ReaderRoute.highlight`).
struct FalHost: View {
    @Environment(AppModel.self) private var app
    @Environment(GameStats.self) private var stats
    @Environment(FalHistory.self) private var history
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var stage: FalStage

    /// Where the fal is: the intro, the list of past fals, a result (with the day it was taken) or its card.
    enum FalStage: Hashable {
        case intro
        case history
        case result(FalEntry)
        case share(String)
    }

    init(start: FalStart, today: TehranDay) {
        _stage = State(initialValue: Self.stage(for: start, today: today))
    }

    static func stage(for start: FalStart, today: TehranDay) -> FalStage {
        switch start {
        case .intro: .intro
        case .history: .history
        case .result(let path): .result(FalEntry(day: today, path: path))
        case .share(let path): .share(path)
        }
    }

    var body: some View {
        Group {
            switch stage {
            case .intro:
                FalIntroScreen(close: app.closeGame, showHistory: { go(.history) }) { path in
                    history.add(path: path, on: stats.today)
                    go(.result(FalEntry(day: stats.today, path: path)))
                }
            case .history:
                FalHistoryScreen(close: app.closeGame, open: { go(.result($0)) }, intro: { go(.intro) })
            case .result(let entry):
                FalResultScreen(entry: entry, close: app.closeGame, share: { go(.share(entry.path)) }, again: { go(.intro) })
            case .share(let path):
                FalShareScreen(path: path, close: app.closeGame)
            }
        }
        .id(stage)
        .transition(.opacity)
    }

    private func go(_ next: FalStage) {
        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.25)) { stage = next }
    }
}
