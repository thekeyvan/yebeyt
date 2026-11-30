import SwiftUI

/// What a screen that needs the server says when it didn't come (board `EmptyOffline`): «اینترنت نیست» with «دوباره»
/// and what still works without it. `APIError.persianMessage` stays for toasts.
struct OfflineState: View {
    @Environment(AppModel.self) private var app
    let message: String
    let retry: () -> Void

    /// The line of a screen: «<what> بدون اینترنت نمیان. وصل که بشی «دوباره» رو بزن.»
    static func line(_ what: String, comes: String = "نمیان") -> String { "\(what) بدون اینترنت \(comes). وصل که بشی «دوباره» رو بزن." }

    var body: some View {
        EmptyState(
            title: "اینترنت نیست", message: message, action: EmptyAction("دوباره", icon: ArtIcon.refresh, run: retry),
            chips: EmptyChips(title: "بدون اینترنت هم می‌شه", items: [
                .init(label: "خوندن", color: Tokens.Colors.lapis) { app.select(.explore) },
                .init(label: "بازی‌های تکی", color: Tokens.Colors.amber) { app.select(.games) },
                .init(label: "دیوانت", color: Tokens.Colors.magenta) {
                    app.select(.me)
                    app.mePath = [.divan]
                },
            ])
        ) {
            EmptyPictures.offline()
        }
        .padding(.top, 24)
        .accessibilityIdentifier("offlineState")
    }
}
