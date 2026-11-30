import SwiftUI

/// What a solo game says when its round could not start (board `EmptyGameFailed`) instead of closing without a word: گوش کن,
/// which needs Ganjoor's recitations, says it wants the internet; the others say they did not open. Both give «دوباره» and
/// the games that work without the internet.
struct GameFailedView: View {
    let kind: GameKind
    let retry: () -> Void
    @Environment(AppModel.self) private var app

    /// The games that need nothing from the network, other than this one (جورچین, حدس شاعر, مصراع دوم; from کتاب the first three).
    static func offlineGames(besides kind: GameKind) -> [GameKind] {
        Array([GameKind.jigsaw, .poet, .misra, .book].filter { $0 != kind }.prefix(3))
    }

    var body: some View {
        GameEmptyView(
            game: kind, title: title, message: message, action: EmptyAction("دوباره", icon: ArtIcon.refresh, run: retry),
            chips: EmptyChips(title: "اینا الان هم بازی می‌شن", items: Self.offlineGames(besides: kind).map { game in
                EmptyChips.Chip(label: game.name, color: game.background.0) { app.play(game.route) }
            })
        ) {
            if kind == .listen { EmptyPictures.mute() } else { EmptyPictures.poemFailed() }
        }
    }

    private var title: String { kind == .listen ? "گوش کن اینترنت می‌خواد" : "این بازی الان باز نشد" }

    private var message: String {
        kind == .listen
            ? "خوانش‌ها از گنجور میان و الان نرسیدن. بازی‌های دیگه بدون اینترنت هم کار می‌کنن."
            : "نشد که این دور رو بسازم. بازی‌های دیگه الان هم کار می‌کنن؛ یه بار دیگه هم امتحان کن."
    }
}
