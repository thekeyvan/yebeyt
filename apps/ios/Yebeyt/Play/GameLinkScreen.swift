import SwiftUI

/// A game's link, `yebeyt.com/g/<code>` (a Universal Link, or a link tapped in a chat): the seat is taken by the code and the
/// game opens in the link's place by its kind (مشاعره, رودررو or the فال دونفره). A game that is over or never was, or one somebody
/// joined first, says so. A guest was asked for an account before this opened.
struct GameLinkScreen: View {
    let code: String
    @Environment(AppModel.self) private var app
    @Environment(FriendGames.self) private var games
    @State private var failure: JoinFailure?
    @State private var attempt = 0

    var body: some View {
        Group {
            switch failure {
            case .gone?:
                GameEmptyView(
                    title: "این بازی پیدا نشد یا تموم شده", message: "بازی‌ها یه مدتی باز می‌مونن. شاید هم لینکش کامل نرسیده.",
                    action: EmptyAction("برو به بازی‌ها") { toGames() },
                    picture: { EmptyPictures.challengeGone(code: nil) }
                )
            case .full?:
                GameEmptyView(
                    title: "یکی دیگه زودتر اومده", message: "این بازی دو نفره‌ست و جاش پر شده. می‌تونی یه بازی تازه بسازی.",
                    action: EmptyAction("بازی با دوست") { app.play(.lobby(LobbyStart())) },
                    link: EmptyAction("برو به بازی‌ها") { toGames() },
                    picture: { EmptyPictures.challengeGone(code: nil) }
                )
            case .offline?:
                GameEmptyView(
                    title: "نرسید", message: "اینترنت نیست یا بازی الان باز نشد. یه بار دیگه امتحان کن.",
                    action: EmptyAction("دوباره", icon: ArtIcon.refresh) { attempt += 1 },
                    picture: { EmptyPictures.offline() }
                )
            case nil:
                GameLoadingView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .dottedPaper()
        .task(id: attempt) {
            failure = nil
            switch await games.join(code: code) {
            case .success(let game): app.play(game.route)
            case .failure(let reason): failure = reason
            }
        }
    }

    private func toGames() {
        app.closeGame()
        app.select(.games)
    }
}
