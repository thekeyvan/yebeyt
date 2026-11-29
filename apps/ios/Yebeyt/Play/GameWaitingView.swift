import SwiftUI

/// What مشاعره and رودررو show while their game is read: the spinner with the close button, and after an error or ten seconds
/// the reason with a way out («این بازی پیدا نشد یا تموم شده» with «برو به بازی‌ها», or «نرسید» with «دوباره»).
struct GameWaitingView: View {
    let gameID: String
    @Environment(AppModel.self) private var app
    @Environment(FriendGames.self) private var games
    @State private var timedOut = false
    @State private var attempt = 0

    var body: some View {
        Group {
            switch games.loadFailures[gameID] ?? (timedOut ? .offline : nil) {
            case .gone?:
                GameEmptyView(
                    title: "این بازی پیدا نشد یا تموم شده", message: "بازی‌ها یه مدتی باز می‌مونن. شاید هم لینکش کامل نرسیده.",
                    action: EmptyAction("برو به بازی‌ها") {
                        app.closeGame()
                        app.select(.games)
                    }
                )
            case .offline?:
                GameEmptyView(
                    title: "نرسید", message: "اینترنت نیست یا بازی الان باز نشد. یه بار دیگه امتحان کن.",
                    action: EmptyAction("دوباره") {
                        timedOut = false
                        attempt += 1
                        Task { await games.load(gameID) }
                    }
                )
            case nil:
                GameLoadingView()
            }
        }
        .task(id: attempt) {
            try? await Task.sleep(for: .seconds(10))
            timedOut = true
        }
    }
}
