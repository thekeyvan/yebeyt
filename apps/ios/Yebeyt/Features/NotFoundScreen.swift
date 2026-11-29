import SwiftUI

/// What a pushed screen shows when the book, section, poet or mood it was opened for isn't there.
struct NotFoundScreen: View {
    var title = "این صفحه پیدا نشد"
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            BackButton().padding(.horizontal, 18).padding(.top, 8)
            Spacer()
            EmptyState(
                title: title,
                message: "شاید لینکش کامل نبوده، یا این کتاب، بازی یا آدم دیگه اینجا نیست.",
                action: EmptyAction("برو به خونه") { app.goHome() },
                link: EmptyAction("برگرد") { dismiss() }
            )
            Spacer()
        }
        .dottedPaper()
        .toolbar(.hidden, for: .navigationBar)
    }
}
