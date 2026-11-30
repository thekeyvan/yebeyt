import SwiftUI

/// The picture of the fal's story: night lapis, «فال من از حافظ», the couplet, the first sentence of what Hafez says
/// (left out when there is no reading) and yebeyt.com. It carries no name and no wish. `FalShareScreen` shows it small,
/// and `image(for:)` draws it at 1080×1920.
struct FalStoryCard: View {
    let couplet: Couplet
    let sentence: String?

    var body: some View {
        VStack(spacing: 16) {
            Text("فال من از حافظ").font(.title(28, scaled: false)).padding(.top, 8)
            VStack(spacing: 0) {
                Text(couplet.m1)
                if !couplet.m2.isEmpty { Text(couplet.m2) }
            }
            .font(.poem(19, scaled: false)).lineSpacing(12).multilineTextAlignment(.center).foregroundStyle(Tokens.Colors.ink)
            .padding(.horizontal, 14).padding(.vertical, 20)
            .frame(maxWidth: .infinity)
            .background(RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white))
            .padding(.top, 62)
            if let sentence {
                Text(sentence).font(.ui(16, scaled: false)).lineSpacing(6).lineLimit(4).multilineTextAlignment(.center).foregroundStyle(Color.white.opacity(0.88))
            }
            Spacer(minLength: 0)
            HStack(spacing: 8) {
                HStack(spacing: 4) {
                    RoundedRectangle(cornerRadius: 3).fill(Tokens.Colors.lapis).overlay(RoundedRectangle(cornerRadius: 3).strokeBorder(.white, lineWidth: 2)).frame(width: 12, height: 17)
                    RoundedRectangle(cornerRadius: 3).fill(Tokens.Colors.fire).overlay(RoundedRectangle(cornerRadius: 3).strokeBorder(.white, lineWidth: 2)).frame(width: 12, height: 17)
                }
                Text("yebeyt.com · یه بیت").font(.ui(16, weight: .bold, scaled: false))
            }
        }
        .foregroundStyle(.white)
        .padding(EdgeInsets(top: 44, leading: 28, bottom: 36, trailing: 28))
        .frame(width: 360, height: 640)
        .overlay(alignment: .topTrailing) { NabatSticker(height: 110).rotationEffect(.degrees(-14)).offset(x: 40, y: 82) }
        .background { DottedPaper(paper: FalPalette.night, dot: FalPalette.nightDots) }
        .environment(\.layoutDirection, .rightToLeft)
    }

    /// The card as an image (1080×1920).
    @MainActor
    static func image(couplet: Couplet, sentence: String?) -> UIImage? {
        let renderer = ImageRenderer(content: FalStoryCard(couplet: couplet, sentence: sentence))
        renderer.scale = 3
        return renderer.uiImage
    }
}
