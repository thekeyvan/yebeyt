import SwiftUI

/// What a screen says when it has nothing to show or could not load: a picture (`EmptyArt`), a title, one line, what
/// else the board puts under the line (`extra`), the way out (a main button and at most one link) and, when something
/// still works, the chips of what does.
struct EmptyState<Picture: View, Extra: View>: View {
    let title: String
    let message: String
    var action: EmptyAction?
    var link: EmptyAction?
    var chips: EmptyChips?
    /// The colours of the title and the line: the paper's, or a reader theme's.
    var ink = Tokens.Colors.ink
    var muted = Tokens.Colors.muted
    @ViewBuilder var picture: Picture
    @ViewBuilder var extra: Extra

    var body: some View {
        VStack(spacing: 12) {
            picture
            Text(title).font(.title(26)).foregroundStyle(ink).multilineTextAlignment(.center)
                .accessibilityAddTraits(.isHeader)
            Text(message).font(.ui(15)).foregroundStyle(muted).multilineTextAlignment(.center)
            extra
            EmptyButtons(action: action, link: link)
            if let chips { EmptyChipsRow(chips: chips) }
        }
        .padding(.horizontal, 28)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("emptyState")
    }
}

extension EmptyState where Extra == EmptyView {
    init(
        title: String, message: String, action: EmptyAction? = nil, link: EmptyAction? = nil, chips: EmptyChips? = nil, ink: Color = Tokens.Colors.ink,
        muted: Color = Tokens.Colors.muted, @ViewBuilder picture: () -> Picture
    ) {
        self.init(title: title, message: message, action: action, link: link, chips: chips, ink: ink, muted: muted, picture: picture) { EmptyView() }
    }
}

extension EmptyState where Picture == EmptyView, Extra == EmptyView {
    init(title: String, message: String, action: EmptyAction? = nil, link: EmptyAction? = nil, chips: EmptyChips? = nil) {
        self.init(title: title, message: message, action: action, link: link, chips: chips) { EmptyView() }
    }
}

/// «بدون اینترنت هم می‌شه: …» (what still works): a line and chips that each open something.
struct EmptyChips {
    struct Chip: Identifiable {
        let label: String
        let color: Color
        let run: () -> Void
        var id: String { label }
    }

    let title: String
    let items: [Chip]
}

private struct EmptyChipsRow: View {
    let chips: EmptyChips

    var body: some View {
        VStack(spacing: 8) {
            Text(chips.title).font(.ui(12, weight: .bold)).foregroundStyle(Color(hex: 0x8A8698))
            WrapLayout(spacing: 8, lineSpacing: 8, centered: true) {
                ForEach(chips.items) { chip in
                    Button(action: chip.run) {
                        HStack(spacing: 6) {
                            Circle().fill(chip.color).frame(width: 10, height: 10)
                            Text(chip.label).font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                        }
                        .padding(.horizontal, 12)
                        .frame(height: 36)
                        .background(Capsule().fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 3, y: 2))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .padding(.top, 4)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("emptyChips")
    }
}

/// A button or link of an empty screen: its words and what it does.
struct EmptyAction {
    let label: String
    /// The SVG path of a little icon before the words («دوباره» has the circling arrow).
    var icon: String?
    let run: () -> Void

    init(_ label: String, icon: String? = nil, run: @escaping () -> Void) {
        self.label = label
        self.icon = icon
        self.run = run
    }
}

/// The same inside a section of a screen: a dashed card, with a picture when the board has one.
struct EmptyCard<Picture: View>: View {
    let title: String
    let message: String
    var action: EmptyAction?
    var link: EmptyAction?
    @ViewBuilder var picture: Picture

    private var pictured: Bool { Picture.self != EmptyView.self }

    var body: some View {
        VStack(spacing: 8) {
            picture
            Text(title).font(.title(pictured ? 22 : 20)).foregroundStyle(Tokens.Colors.ink).multilineTextAlignment(.center)
            Text(message).font(.ui(13)).foregroundStyle(Tokens.Colors.muted).multilineTextAlignment(.center)
            EmptyButtons(action: action, link: link)
        }
        .padding(18)
        .frame(maxWidth: .infinity)
        .background {
            if pictured { RoundedRectangle(cornerRadius: Tokens.Sticker.Radius.card).fill(Tokens.Colors.white.opacity(0.7)) }
        }
        .overlay {
            RoundedRectangle(cornerRadius: Tokens.Sticker.Radius.card)
                .strokeBorder(Color(hex: 0xC9C5D3), style: StrokeStyle(lineWidth: 3, dash: [8, 6]))
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("emptyCard")
    }
}

extension EmptyCard where Picture == EmptyView {
    init(title: String, message: String, action: EmptyAction? = nil, link: EmptyAction? = nil) {
        self.init(title: title, message: message, action: action, link: link) { EmptyView() }
    }
}

/// The same as one row of a screen's section (the profile's divan): a picture disc, the words and a small button, in a
/// dashed card.
struct EmptyStrip<Icon: View>: View {
    let title: String
    let message: String
    let action: EmptyAction
    @ViewBuilder var icon: Icon

    var body: some View {
        HStack(spacing: 12) {
            icon.accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.ui(15, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                Text(message).font(.ui(12)).foregroundStyle(Tokens.Colors.muted).lineSpacing(3)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Button(action: action.run) {
                Text(action.label).font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.white)
                    .padding(.horizontal, 14).frame(height: 38)
                    .background(Capsule().fill(Tokens.Colors.lapis))
            }
            .buttonStyle(.plain)
        }
        .padding(14)
        .background(RoundedRectangle(cornerRadius: 22).fill(Tokens.Colors.white))
        .overlay { RoundedRectangle(cornerRadius: 22).strokeBorder(Color(hex: 0xC9C5D3), style: StrokeStyle(lineWidth: 3, dash: [8, 6])) }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("emptyStrip")
    }
}

private struct EmptyButtons: View {
    let action: EmptyAction?
    let link: EmptyAction?

    var body: some View {
        if let action {
            Button(action: action.run) {
                if let icon = action.icon {
                    HStack(spacing: 8) {
                        ArtGlyph(path: icon, size: 18, width: 2.6)
                        Text(action.label)
                    }
                } else {
                    Text(action.label)
                }
            }
            .buttonStyle(.sticker(.primary)).padding(.top, 6)
        }
        if let link {
            Button(link.label, action: link.run).font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.lapis)
        }
    }
}
