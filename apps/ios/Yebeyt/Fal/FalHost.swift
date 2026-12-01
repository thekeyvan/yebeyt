import SwiftUI

/// «فال حافظ» over the tabs, as one cover like a game: the intro and its ring, the result, the card to share and the list
/// of past fals, and the فال دونفره (the friend to take it with, both holding, their result). The whole ghazal is the reader, opened over this cover (`ReaderRoute.highlight`).
struct FalHost: View {
    @Environment(AppModel.self) private var app
    @Environment(GameStats.self) private var stats
    @Environment(FalHistory.self) private var history
    @Environment(AccountModel.self) private var account
    @Environment(Session.self) private var session
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var stage: FalStage

    /// Where the fal is: the intro, the list of past fals, a result (with the day it was taken) or its card, the friends to
    /// choose from, both holding, or the result of a فال دونفره (the ghazal and the friend).
    enum FalStage: Hashable {
        case intro
        case history
        case result(FalEntry)
        case share(String)
        case friend
        case pair(FalPairStart)
        case pairResult(path: String, friend: PersonShort)
    }

    init(start: FalStart, today: TehranDay) {
        _stage = State(initialValue: Self.stage(for: start, today: today))
    }

    static func stage(for start: FalStart, today: TehranDay) -> FalStage {
        switch start {
        case .intro: .intro
        case .history: .history
        case .result(let path, let day): .result(FalEntry(day: day ?? today, path: path))
        case .share(let path): .share(path)
        case .friend: .friend
        case .pair(let pair): .pair(pair)
        }
    }

    var body: some View {
        Group {
            switch stage {
            case .intro:
                FalIntroScreen(close: app.closeGame, showHistory: { go(.history) }, withFriend: { account.require(.fal) { go(.friend) } }) { path in
                    history.add(path: path, on: stats.today)
                    StatsCenter.shared.event(.falDone)
                    go(.result(FalEntry(day: stats.today, path: path)))
                }
            case .history:
                FalHistoryScreen(close: app.closeGame, open: { go(.result($0)) }, intro: { go(.intro) })
            case .result(let entry):
                FalResultScreen(entry: entry, close: app.closeGame, share: { go(.share(entry.path)) }, again: { go(.intro) })
            case .share(let path):
                FalShareScreen(path: path, close: app.closeGame)
            case .friend:
                FalFriendScreen(
                    session: session, close: { go(.intro) },
                    invite: { go(.pair(FalPairStart(friend: $0, fromList: true))) }, wait: { go(.pair(FalPairStart(gameID: $0.id, fromList: true))) }
                )
            case .pair(let start):
                FalPairScreen(start: start, close: { if start.fromList { go(.friend) } else { app.closeGame() } }) { path, friend in
                    history.add(path: path, on: stats.today)
                    StatsCenter.shared.event(.falPairDone)
                    go(.pairResult(path: path, friend: friend))
                }
            case .pairResult(let path, let friend):
                FalResultScreen(
                    entry: FalEntry(day: stats.today, path: path), close: app.closeGame, share: { go(.share(path)) }, again: { go(.intro) },
                    partner: FalPartner(person: friend)
                )
            }
        }
        .id(stage)
        .transition(.opacity)
    }

    private func go(_ next: FalStage) {
        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.25)) { stage = next }
    }
}
