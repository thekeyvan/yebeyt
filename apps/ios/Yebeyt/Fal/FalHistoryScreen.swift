import SwiftUI

/// `FalHistory`: «فال‌های من», the past fals of this phone with their day and ghazal, newest first; a row opens that fal's
/// result. With none yet it is `EmptyFalHistory` («یه فال بگیر» → the intro). The wish is never written anywhere.
struct FalHistoryScreen: View {
    @Environment(Library.self) private var library
    @Environment(FalHistory.self) private var history
    @Environment(ReaderMarks.self) private var marks
    @Environment(GameStats.self) private var stats
    let close: () -> Void
    let open: (FalEntry) -> Void
    let intro: () -> Void
    @State private var poems: [String: IndexedPoem] = [:]

    var body: some View {
        VStack(spacing: 14) {
            if history.entries.isEmpty { emptyHeader } else { FalBar(title: "فال‌های من", subtitle: "فقط روی همین گوشی، فقط برای خودت", close: close) }
            if history.entries.isEmpty {
                Spacer()
                EmptyState(
                    title: "هنوز فالی نگرفتی", message: "فال‌هات اینجا می‌مونن، با روز و غزلش. نیتت هیچ‌جا نوشته نمی‌شه.",
                    action: EmptyAction("یه فال بگیر", run: intro)
                ) { EmptyPictures.falHistory() }
                Spacer()
            } else {
                ScrollView {
                    VStack(spacing: 10) {
                        ForEach(history.entries) { entry in row(entry) }
                        Text("نیتت جایی نوشته نمی‌شه. فقط غزل و روزش می‌مونه.")
                            .font(.ui(12)).foregroundStyle(Color(hex: 0x8A8698)).lineSpacing(5).multilineTextAlignment(.center).padding(.top, 4)
                    }
                    .padding(.horizontal, 20)
                    .padding(.bottom, 24)
                }
                .scrollIndicators(.hidden)
            }
        }
        .padding(.top, 8)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .task { poems = Dictionary(await FalGhazal.ghazals(in: library).map { ($0.path, $0) }, uniquingKeysWith: { first, _ in first }) }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("falHistoryScreen")
    }

    /// The empty board's header: the title at the start, the close button at the end.
    private var emptyHeader: some View {
        HStack(spacing: 10) {
            FalRoundButton(label: "بستن", id: "falClose", action: close) { LineIcon(shape: CloseIcon(), size: 18, lineWidth: 2.6, fill: nil) }
            Text("فال‌های من").font(.title(26)).foregroundStyle(Tokens.Colors.ink).accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 20)
    }

    private func row(_ entry: FalEntry) -> some View {
        let number = FalGhazal.number(ofPath: entry.path).map { "غزل \(PersianDigits.string($0))" }
        let day = entry.day == stats.today ? "امروز" : entry.day.shortLine
        let line = [day, number].compactMap { $0 }.joined(separator: " · ")
        let kept = marks.contains(.kept, poemPath: entry.path, couplet: 0)
        return Button { open(entry) } label: {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(poems[entry.path]?.first ?? " ").font(.poem(17)).lineSpacing(6).foregroundStyle(Tokens.Colors.ink).multilineTextAlignment(.leading)
                    Text(line).font(.ui(12)).foregroundStyle(Color(hex: 0x8A8698))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                LineIcon(shape: BookmarkIcon(), size: 18, lineWidth: 2.2, fill: kept ? Tokens.Colors.lapis : nil)
                    .foregroundStyle(kept ? Tokens.Colors.lapis : Tokens.Colors.ring)
            }
            .padding(14)
            .background(RoundedRectangle(cornerRadius: 20).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.06), radius: 4, y: 2))
        }
        .buttonStyle(.press)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(poems[entry.path]?.first ?? ""), \(line)")
        .accessibilityAddTraits(.isButton)
        .accessibilityIdentifier("falRow")
    }
}
