import SwiftUI

/// The game in front of the tabs, as a full screen of its own (no tab bar). It is a layer of the root view (`CoverLayer`,
/// which rises with it as one piece), not a modal, so the reader can open over it («کل شعر») and a couplet can leave the
/// reader for a game in one step.
struct GameHost: View {
    let route: GameRoute
    @Environment(GameDeck.self) private var deck
    @Environment(GameStats.self) private var stats
    @Environment(AppModel.self) private var app
    /// «دوباره» on a missing puzzle picks again.
    @State private var picks = 0

    var body: some View {
        Group {
            switch route {
            case .daily:
                if let puzzle = pickDaily() {
                    DailyScreen(puzzle: puzzle, day: stats.today, stats: stats)
                } else {
                    GameEmptyView(
                        game: .daily, title: "معمای امروز هنوز نرسیده", message: "یه لحظه دیگه دوباره سر بزن. رشته‌ات سر جاشه، امروز تا نصف‌شب وقت داری.",
                        action: EmptyAction("دوباره", icon: ArtIcon.refresh) { picks += 1 },
                        link: EmptyAction("تا اون موقع یه جورچین بزن") { app.play(.jigsaw(.deck)) },
                        picture: { EmptyPictures.dailyMissing() }
                    )
                }
            case .jigsaw(let start):
                JigsawScreen(start: start)
            case .quiz(let start):
                QuizScreen(start: start)
            case .match:
                MatchScreen()
            case .lobby(let start):
                LobbyScreen(start: start)
            case .mosh(let id):
                MoshScreen(gameID: id)
            case .duel(let id):
                DuelScreen(gameID: id)
            case .challenge(let code):
                ChallengeAcceptScreen(code: code)
            case .gameLink(let code):
                GameLinkScreen(code: code)
            case .fal(let start):
                FalHost(start: start, today: stats.today)
            case .challengeRound(let game, let invite):
                if game == .jigsaw { JigsawScreen(start: .deck, invite: invite) } else { QuizScreen(start: .poet, invite: invite) }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { DottedPaper().ignoresSafeArea() }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("gameHost")
    }

    private func pickDaily() -> DailyPuzzle? {
        _ = picks
        #if DEBUG
        if app.dailyMissing { return nil }
        #endif
        return DailyPuzzle.pick(day: stats.today, from: deck)
    }
}
