import SwiftUI

/// The reader while the poem comes (board `EmptyReaderLoading`): the shape of the page, quietly, and after ten seconds «دوباره».
struct ReaderLoadingShape: View {
    let theme: ReaderTheme
    let retry: () -> Void
    @State private var slow = false
    /// «دوباره» counts here: each count shows the waiting line again and starts the ten seconds over.
    @State private var restarts = 0

    /// How long the page may take before it offers «دوباره».
    static let patience = Duration.seconds(10)

    private var bar: Color { theme.isDark ? theme.secondary.opacity(0.3) : Tokens.Colors.trackLight }

    var body: some View {
        VStack(spacing: 22) {
            Spacer()
            VStack(spacing: 14) {
                Capsule().fill(bar).frame(height: 18).frame(maxWidth: .infinity, alignment: .leading).scaleEffect(x: 0.78, anchor: .leading)
                Capsule().fill(bar).frame(height: 18).frame(maxWidth: .infinity, alignment: .trailing).scaleEffect(x: 0.7, anchor: .trailing)
                Capsule().fill(bar).frame(width: 60, height: 10).padding(.top, 10)
            }
            .padding(EdgeInsets(top: 34, leading: 22, bottom: 34, trailing: 22))
            .background(RoundedRectangle(cornerRadius: 26).fill(theme.isDark ? theme.secondary.opacity(0.15) : Tokens.Colors.white))
            HStack(spacing: 14) {
                ForEach(0..<4, id: \.self) { _ in Circle().fill(bar).frame(width: 48, height: 48) }
            }
            if slow {
                Button {
                    slow = false
                    restarts += 1
                    retry()
                } label: {
                    HStack(spacing: 8) {
                        ArtGlyph(path: ArtIcon.refresh, size: 18, width: 2.6)
                        Text("دوباره")
                    }
                }
                .buttonStyle(.sticker(.primary))
            } else {
                HStack(spacing: 8) {
                    HStack(spacing: 4) {
                        RoundedRectangle(cornerRadius: 3).fill(Tokens.Colors.lapis).frame(width: 8, height: 12)
                        RoundedRectangle(cornerRadius: 3).fill(Tokens.Colors.fire).frame(width: 8, height: 12).offset(y: -3)
                    }
                    Text("داره باز می‌شه…").font(.ui(13)).foregroundStyle(theme.secondary)
                }
                .accessibilityElement(children: .combine)
            }
            Spacer()
        }
        .padding(.horizontal, 28)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("readerLoading")
        .task(id: restarts) {
            try? await Task.sleep(for: Self.patience)
            if !Task.isCancelled { slow = true }
        }
    }
}

/// A poem that is not there at all, a bad link or Ganjoor's 404 (board `EmptyNotFound`): the way home, and back out of the reader.
struct ReaderMissing: View {
    @Environment(AppModel.self) private var app
    let theme: ReaderTheme
    let close: () -> Void

    var body: some View {
        EmptyState(
            title: "این شعر پیدا نشد", message: "شاید لینکش کامل نبوده، یا این کتاب، بازی یا آدم دیگه اینجا نیست.",
            action: EmptyAction("برو به خونه") {
                app.closeReader()
                app.goHome()
            },
            link: EmptyAction("برگرد", run: close), ink: theme.foreground, muted: theme.secondary
        ) {
            EmptyPictures.notFound()
        }
        .padding(.top, 8)
        .accessibilityIdentifier("poemMissing")
    }
}

/// A poem that is not on the phone and did not come (board `EmptyPoemOffline`): «دوباره» and the bundled books, which open without the internet.
struct ReaderOffline: View {
    @Environment(AppModel.self) private var app
    @Environment(Library.self) private var library
    @Environment(PoetryStore.self) private var poetry
    let theme: ReaderTheme
    let retry: () -> Void

    /// The library's books whose poems are bundled, in the library's order.
    private var chips: [EmptyChips.Chip] {
        let bundled = poetry.bundledPaths
        return library.books.filter { book in bundled.contains { $0 == book.path || $0.hasPrefix(book.path + "/") } }
            .map { book in .init(label: book.title, color: book.color.color) { app.openBook(id: book.id) } }
    }

    var body: some View {
        EmptyState(
            title: "این شعر هنوز روی گوشیت نیست", message: "برای باز کردنش یه بار اینترنت لازمه. بعدش همیشه روی گوشی می‌مونه.",
            action: EmptyAction("دوباره", icon: ArtIcon.refresh, run: retry),
            chips: EmptyChips(title: "اینا بدون اینترنت هم باز می‌شن", items: chips), ink: theme.foreground, muted: theme.secondary
        ) {
            EmptyPictures.poemFailed()
        }
        .padding(.top, 8)
        .accessibilityIdentifier("poemOffline")
    }
}
