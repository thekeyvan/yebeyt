import SwiftUI
import UIKit

/// `FalShare`: the card as a picture and the four ways to send it: استوری (the share sheet with the picture), پیام‌ها (a
/// friend, asking for an account), ذخیره (the photos) and بیشتر (the share sheet with the text). Never a name or a wish.
struct FalShareScreen: View {
    @Environment(AppModel.self) private var app
    @Environment(Library.self) private var library
    @Environment(PoetryStore.self) private var store
    @Environment(AccountModel.self) private var account
    @Environment(Session.self) private var session
    @Environment(\.falReadings) private var readings
    let path: String
    let close: () -> Void
    @State private var result: FalResult?
    @State private var sharing: [Any]?
    @State private var choosingFriend = false
    @State private var saver = ImageSaver()

    private var sentence: String? { result?.reading.map(FalReadings.firstSentence) }

    var body: some View {
        VStack(spacing: 16) {
            FalBar(title: "کارتِ فالت", subtitle: "اسم و نیتت روش نیست", close: close).padding(.top, 8)
            Spacer(minLength: 0)
            if let result { card(result) }
            Spacer(minLength: 0)
            channels
        }
        .padding(.bottom, 30)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .task(id: path) { result = await FalResult.load(path: path, store: store, library: library, readings: readings) }
        .sheet(isPresented: Binding(get: { sharing != nil }, set: { if !$0 { sharing = nil } })) {
            ShareSheet(items: sharing ?? []).presentationDetents([.medium, .large])
        }
        .sheet(isPresented: $choosingFriend) {
            FalSendSheet(session: session, key: ReaderMarks.key(poemPath: path, couplet: 0)) { app.showToast($0) }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("falShareScreen")
    }

    /// The story card, small, tilted, with its white border.
    private func card(_ result: FalResult) -> some View {
        let scale = 262.0 / 360
        return FalStoryCard(couplet: result.first, sentence: sentence)
            .scaleEffect(scale)
            .frame(width: 262, height: 640 * scale)
            .clipShape(RoundedRectangle(cornerRadius: 28))
            .overlay(RoundedRectangle(cornerRadius: 28).strokeBorder(Tokens.Colors.white, lineWidth: 6))
            .stickerShadow(ArtShadow.lifted)
            .rotationEffect(.degrees(-3))
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("کارتِ فال: \(result.first.m1)، \(result.first.m2)")
            .accessibilityIdentifier("falCard")
    }

    private var channels: some View {
        HStack(spacing: 8) {
            channel("استوری", id: "falChannelStory", fill: Tokens.Colors.magenta, ink: .white) { StoryIcon(size: 24) } action: {
                guard let result, let image = FalStoryCard.image(couplet: result.first, sentence: sentence) else { return }
                sharing = [image]
            }
            channel("پیام‌ها", id: "falChannelMessages", fill: Tokens.Colors.lapis, ink: .white) {
                LineIcon(shape: SVGShape(d: ArtIcon.plane), size: 24, lineWidth: 2.2, fill: nil)
            } action: {
                account.require(.messages) { choosingFriend = true }
            }
            channel("ذخیره", id: "falChannelSave", fill: Tokens.Colors.ink, ink: .white) {
                LineIcon(shape: SVGShape(d: "M12 4v11M7 10.5l5 5 5-5M5 20h14"), size: 24, lineWidth: 2.2, fill: nil)
            } action: {
                guard let result, let image = FalStoryCard.image(couplet: result.first, sentence: sentence) else { return }
                saver.save(image) { app.showToast($0 ? "تو عکس‌هات ذخیره شد" : "ذخیره نشد") }
            }
            channel("بیشتر", id: "falChannelMore", fill: .white, ink: Tokens.Colors.ink) {
                LineIcon(shape: MoreIcon(), size: 24, lineWidth: 2.2, fill: nil)
            } action: {
                if let result { sharing = [result.shareText] }
            }
        }
        .padding(.horizontal, 8).padding(.vertical, 16)
        .background(RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 6, y: 3))
        .padding(.horizontal, 20)
    }

    private func channel(_ title: String, id: String, fill: Color, ink: Color, @ViewBuilder icon: () -> some View, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 6) {
                icon().foregroundStyle(ink).frame(width: 56, height: 56)
                    .background(Circle().fill(fill).overlay(Circle().strokeBorder(Tokens.Colors.white, lineWidth: 4)).stickerShadow(ArtShadow.resting))
                Text(title).font(.ui(12, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
            }
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
        .accessibilityIdentifier(id)
    }
}

/// Saves a picture to the photos (the add-only permission is asked on the first save) and says whether it worked.
@MainActor
final class ImageSaver: NSObject {
    private var done: ((Bool) -> Void)?

    func save(_ image: UIImage, done: @escaping (Bool) -> Void) {
        self.done = done
        UIImageWriteToSavedPhotosAlbum(image, self, #selector(finished(_:error:context:)), nil)
    }

    @objc private func finished(_ image: UIImage, error: NSError?, context: UnsafeRawPointer) {
        done?(error == nil)
        done = nil
    }
}
