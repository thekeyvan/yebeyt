import SwiftUI

/// `FalResult`, back on paper: the fal's couplet on the big card, what Hafez says, کل غزل · بشنو · نگه دار, the next
/// couplets fading out, «کارتش رو بفرست» and «برای یه نیت دیگه».
struct FalResultScreen: View {
    @Environment(AppModel.self) private var app
    @Environment(Library.self) private var library
    @Environment(PoetryStore.self) private var store
    @Environment(ReaderMarks.self) private var marks
    @Environment(GameStats.self) private var stats
    @Environment(\.falReadings) private var readings
    let entry: FalEntry
    let close: () -> Void
    let share: () -> Void
    let again: () -> Void
    @State private var result: FalResult?

    var body: some View {
        VStack(spacing: 0) {
            FalBar(title: "فال تو", subtitle: dateLine, close: close) {
                FalRoundButton(label: "بفرست", id: "falShareTop", action: share) {
                    LineIcon(shape: SVGShape(d: ArtIcon.plane), size: 20, lineWidth: 2.2, fill: nil)
                }
            }
            .padding(.top, 8)
            if let result {
                ScrollView {
                    VStack(spacing: 14) {
                        coupletCard(result)
                        if let reading = result.reading { readingCard(reading) }
                        buttons(result)
                        fading(result)
                    }
                    .padding(.horizontal, 20)
                    .padding(.top, 28)
                    .padding(.bottom, 12)
                }
                .scrollIndicators(.hidden)
                .scrollBounceBehavior(.basedOnSize)
            } else {
                Spacer()
            }
            bottom
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .task(id: entry.path) { result = await FalResult.load(path: entry.path, store: store, library: library, readings: readings) }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("falResult")
    }

    /// «امروز · ۷ آذر», or just the day for an older fal.
    private var dateLine: String {
        entry.day == stats.today ? "امروز · \(entry.day.shortLine)" : entry.day.shortLine
    }

    private func coupletCard(_ result: FalResult) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("بیتِ فالت").font(.ui(11, weight: .bold)).foregroundStyle(Tokens.Colors.fire).padding(.top, 4)
            Text(result.first.m1).font(.poem(19)).lineSpacing(10).frame(maxWidth: .infinity, alignment: .leading)
            Text(result.first.m2).font(.poem(19)).lineSpacing(10).frame(maxWidth: .infinity, alignment: .trailing).padding(.trailing, 26)
        }
        .foregroundStyle(Tokens.Colors.ink)
        .padding(EdgeInsets(top: 24, leading: 20, bottom: 18, trailing: 20))
        .background(RoundedRectangle(cornerRadius: 26).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.10), radius: 7, y: 4))
        .overlay(alignment: .topTrailing) {
            NabatSticker(height: 58).rotationEffect(.degrees(-12)).padding(.trailing, 150).offset(y: -30)
        }
        .overlay(alignment: .topTrailing) {
            ArtPill(text: result.tag, fill: Tokens.Colors.magenta, color: .white, size: 12).rotationEffect(.degrees(-6)).padding(.trailing, 16).offset(y: -14)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("بیتِ فالت، \(result.first.m1)، \(result.first.m2)")
        .accessibilityIdentifier("falCouplet")
    }

    private func readingCard(_ reading: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                ArtGlyph(path: ArtIcon.sparkle, size: 16, color: Tokens.Colors.fire, width: 3)
                Text("حافظ چی می‌گه؟").font(.ui(13, weight: .bold))
            }
            Text(reading).font(.ui(14)).lineSpacing(7)
        }
        .foregroundStyle(Tokens.Colors.ink)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(EdgeInsets(top: 14, leading: 16, bottom: 14, trailing: 16))
        .background(FalPalette.amberTint, in: RoundedRectangle(cornerRadius: 22))
        .overlay(alignment: .leading) { UnevenRoundedRectangle(topLeadingRadius: 22, bottomLeadingRadius: 22).fill(Tokens.Colors.amber).frame(width: 6) }
        .clipShape(RoundedRectangle(cornerRadius: 22))
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("falReading")
    }

    private func buttons(_ result: FalResult) -> some View {
        let kept = marks.contains(.kept, poemPath: entry.path, couplet: 0)
        return HStack(spacing: 10) {
            tile("کل غزل", id: "falWhole") { openReader(listen: false) } icon: {
                LineIcon(shape: BookIcon(), size: 22, lineWidth: 2.2, fill: nil)
            }
            if result.canListen {
                tile("بشنو", id: "falListen") { openReader(listen: true) } icon: {
                    PlayIcon().fill(Tokens.Colors.lapis).frame(width: 20, height: 20)
                }
            }
            MarkButton(action: { marks.toggleKept(poemPath: entry.path, couplet: 0) { app.showToast($0, undo: $1) } }) { taps in
                tileLabel("نگه دار") {
                    LineIcon(shape: BookmarkIcon(), size: 22, lineWidth: 2.2, fill: kept ? Tokens.Colors.lapis : nil)
                        .markMotion(.keep, on: kept, id: entry.path, taps: taps)
                }
            }
            .buttonStyle(.press)
            .accessibilityLabel("نگه دار")
            .accessibilityAddTraits(kept ? .isSelected : [])
            .accessibilityIdentifier("falKeep")
        }
    }

    private func tile(_ title: String, id: String, action: @escaping () -> Void, @ViewBuilder icon: () -> some View) -> some View {
        Button(action: action) { tileLabel(title, icon: icon) }
            .buttonStyle(.press)
            .accessibilityLabel(title)
            .accessibilityIdentifier(id)
    }

    private func tileLabel(_ title: String, @ViewBuilder icon: () -> some View) -> some View {
        VStack(spacing: 6) {
            icon().foregroundStyle(Tokens.Colors.lapis).frame(height: 24)
            Text(title).font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 12).padding(.bottom, 10)
        .background(RoundedRectangle(cornerRadius: 18).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.06), radius: 4, y: 2))
    }

    /// The next couplets, fading out: a taste of the ghazal; a tap opens all of it.
    private func fading(_ result: FalResult) -> some View {
        Button { openReader(listen: false) } label: {
            VStack(spacing: 2) {
                ForEach(Array(result.next.enumerated()), id: \.offset) { _, couplet in
                    Text(couplet.m1).font(.poem(16)).frame(maxWidth: .infinity, alignment: .leading)
                    Text(couplet.m2).font(.poem(16)).frame(maxWidth: .infinity, alignment: .trailing)
                }
            }
            .lineSpacing(6)
            .foregroundStyle(Tokens.Colors.muted)
            .padding(.horizontal, 18)
            .frame(maxHeight: 130, alignment: .top)
            .clipped()
            .mask(LinearGradient(stops: [.init(color: .black, location: 0.3), .init(color: .clear, location: 1)], startPoint: .top, endPoint: .bottom))
        }
        .buttonStyle(.plain)
        .accessibilityHidden(true)
    }

    private var bottom: some View {
        VStack(spacing: 10) {
            Button("کارتش رو بفرست", action: share).buttonStyle(GameBigButtonStyle(height: 62, border: 4, fontSize: 20)).accessibilityIdentifier("falShare")
            Button(action: again) { Text("برای یه نیت دیگه").font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.lapis).frame(minHeight: 32) }
                .buttonStyle(.plain)
                .accessibilityIdentifier("falAgain")
        }
        .padding(.horizontal, 20).padding(.bottom, 30).padding(.top, 8)
    }

    private func openReader(listen: Bool) {
        app.openReader(ReaderRoute(path: entry.path, couplet: 0, mode: .scroll, highlight: 0, listen: listen))
    }
}
