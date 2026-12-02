import SwiftUI

enum PushCopy {
    static let title = "وقتی دوستت جواب داد خبرت کنیم؟"
    static let message = "پیام، درخواست دوستی و نوبت بازی رو برات می‌فرستیم. متن پیام‌هات هیچ‌وقت توی اعلان نیست."
    static let yes = "آره"
    static let notNow = "الان نه"
    static let settingsRow = "اعلان‌ها"
    static let on = "روشن"
    static let off = "خاموش"
}

/// Our own question before the system's: «وقتی دوستت جواب داد خبرت کنیم؟».
struct PushAskSheet: View {
    let accept: () -> Void
    let decline: () -> Void
    @Environment(\.dynamicTypeSize) private var textSize

    var body: some View {
        VStack(spacing: 16) {
            Text(PushCopy.title).font(.title(24)).foregroundStyle(Tokens.Colors.ink).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("pushAskTitle")
            Text(PushCopy.message).font(.ui(14)).foregroundStyle(Tokens.Colors.muted).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
            VStack(spacing: 12) {
                Button(action: accept) { Text(PushCopy.yes).frame(maxWidth: .infinity) }
                    .buttonStyle(.sticker(.primary))
                    .accessibilityIdentifier("pushAskYes")
                Button(action: decline) { Text(PushCopy.notNow).frame(maxWidth: .infinity) }
                    .buttonStyle(.sticker(.secondary))
                    .accessibilityIdentifier("pushAskNotNow")
            }
        }
        .padding(EdgeInsets(top: 28, leading: 22, bottom: 16, trailing: 22))
        .frame(maxWidth: .infinity)
        .fitsSheetHeight()
        .stickerSheet()
        .environment(\.layoutDirection, .rightToLeft)
    }
}

extension View {
    /// Shows our notification question over this view while `PushPermission.asking` is set. The root hosts it once.
    func pushAskSheet() -> some View {
        modifier(PushAskHost())
    }
}

private struct PushAskHost: ViewModifier {
    private let permission = PushPermission.shared

    func body(content: Content) -> some View {
        content.sheet(isPresented: Binding(get: { permission.asking != nil }, set: { if !$0 { permission.closed() } })) {
            PushAskSheet(
                accept: { Task { await permission.accept() } },
                decline: { permission.closed() }
            )
        }
    }
}
