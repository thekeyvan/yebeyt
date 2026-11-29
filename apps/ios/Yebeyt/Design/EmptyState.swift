import SwiftUI

/// What a screen says when it has nothing to show or could not load: a title, one line and the way out (a main
/// button and at most one link). The picture slot stays empty until the empty screens get their art.
struct EmptyState<Picture: View>: View {
    let title: String
    let message: String
    var action: EmptyAction?
    var link: EmptyAction?
    @ViewBuilder var picture: Picture

    var body: some View {
        VStack(spacing: 12) {
            picture
            Text(title).font(.title(26)).foregroundStyle(Tokens.Colors.ink).multilineTextAlignment(.center)
                .accessibilityAddTraits(.isHeader)
            Text(message).font(.ui(15)).foregroundStyle(Tokens.Colors.muted).multilineTextAlignment(.center)
            EmptyButtons(action: action, link: link)
        }
        .padding(.horizontal, 28)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("emptyState")
    }
}

extension EmptyState where Picture == EmptyView {
    init(title: String, message: String, action: EmptyAction? = nil, link: EmptyAction? = nil) {
        self.init(title: title, message: message, action: action, link: link) { EmptyView() }
    }
}

/// A button or link of an empty screen: its words and what it does.
struct EmptyAction {
    let label: String
    let run: () -> Void

    init(_ label: String, run: @escaping () -> Void) {
        self.label = label
        self.run = run
    }
}

/// The same inside a section of a screen: a dashed card.
struct EmptyCard: View {
    let title: String
    let message: String
    var action: EmptyAction?
    var link: EmptyAction?

    var body: some View {
        VStack(spacing: 8) {
            Text(title).font(.title(20)).foregroundStyle(Tokens.Colors.ink).multilineTextAlignment(.center)
            Text(message).font(.ui(13)).foregroundStyle(Tokens.Colors.muted).multilineTextAlignment(.center)
            EmptyButtons(action: action, link: link)
        }
        .padding(18)
        .frame(maxWidth: .infinity)
        .overlay {
            RoundedRectangle(cornerRadius: Tokens.Sticker.Radius.card)
                .strokeBorder(Color(hex: 0xC9C5D3), style: StrokeStyle(lineWidth: 3, dash: [8, 6]))
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("emptyCard")
    }
}

private struct EmptyButtons: View {
    let action: EmptyAction?
    let link: EmptyAction?

    var body: some View {
        if let action {
            Button(action.label, action: action.run).buttonStyle(.sticker(.primary)).padding(.top, 6)
        }
        if let link {
            Button(link.label, action: link.run).font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.lapis)
        }
    }
}
