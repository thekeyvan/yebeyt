import SwiftUI

/// What a pushed screen shows when the book, section, poet, mood or person it was opened for isn't there (board `EmptyNotFound`).
struct NotFoundScreen: View {
    var title = "این صفحه پیدا نشد"
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            BackButton().padding(.horizontal, 18).padding(.top, 8)
            Spacer()
            NotFoundState(title: title)
            Spacer()
        }
        .dottedPaper()
        .toolbar(.hidden, for: .navigationBar)
    }
}

/// The picture, the line and «برو به خونه» with «برگرد» of a page that isn't there.
struct NotFoundState: View {
    var title = "این صفحه پیدا نشد"
    /// The line under every «پیدا نشد» (the reader's too).
    static let message = "شاید لینکش کامل نبوده، یا این کتاب، بازی یا آدم دیگه اینجا نیست."
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        EmptyState(
            title: title,
            message: Self.message,
            action: EmptyAction("برو به خونه") { app.goHome() },
            link: EmptyAction("برگرد") { dismiss() }
        ) {
            EmptyPictures.notFound()
        }
    }
}
