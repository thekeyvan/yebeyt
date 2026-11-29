import SwiftUI

/// A couplet whose text has not come to this phone yet: two grey bars and where it is from.
struct CoupletPlaceholder: View {
    let source: String

    var body: some View {
        VStack(spacing: 8) {
            Capsule().fill(Tokens.Colors.trackLight).frame(width: 190, height: 12)
            Capsule().fill(Tokens.Colors.trackLight).frame(width: 150, height: 12)
            Text(source).font(.ui(12)).foregroundStyle(Tokens.Colors.muted)
        }
        .frame(maxWidth: .infinity)
        .padding(EdgeInsets(top: 14, leading: 12, bottom: 10, trailing: 12))
        .background(RoundedRectangle(cornerRadius: 16).fill(Tokens.Colors.boardPaper))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(source.isEmpty ? "متن این بیت هنوز نیومده" : "متن این بیت از \(source) هنوز نیومده")
        .accessibilityIdentifier("coupletPlaceholder")
    }
}
