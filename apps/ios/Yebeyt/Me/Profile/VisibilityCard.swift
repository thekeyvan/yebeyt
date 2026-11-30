import Foundation
import SwiftUI

/// Whose «صفحه‌ت می‌تونه عمومی باشه» card has been answered on this phone (they opened the privacy screen, closed the card, or
/// chose a page in onboarding), so it shows once per account.
enum VisibilityCardSeen {
    static let defaultsKey = "me.visibilityCard.seen"

    static func isSeen(userID: String, defaults: UserDefaults = .standard) -> Bool {
        (defaults.stringArray(forKey: defaultsKey) ?? []).contains(userID)
    }

    static func mark(userID: String, defaults: UserDefaults = .standard) {
        var seen = defaults.stringArray(forKey: defaultsKey) ?? []
        if !seen.contains(userID) { seen.append(userID) }
        defaults.set(seen, forKey: defaultsKey)
    }

    /// The card shows for an account whose page is private and who was never asked.
    static func shows(for user: APIUser?, defaults: UserDefaults = .standard) -> Bool {
        guard let user, user.visibility == .private else { return false }
        return !isSeen(userID: user.id, defaults: defaults)
    }
}

/// The one-time card on the من tab for an account made before public pages: its page can be public. «ببین» opens
/// حریم خصوصی; the cross closes it for good.
struct VisibilityCard: View {
    let open: () -> Void
    let close: () -> Void

    var body: some View {
        HStack(spacing: 12) {
            ArtDisc(size: 46, fill: Tokens.Colors.lapis, border: 3) { ArtGlyph(path: ArtIcon.globe, size: 22, width: 2.2) }.accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text("صفحه‌ت می‌تونه عمومی باشه").font(.ui(15, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                Text("الان فقط دوستات صفحه‌ت رو می‌بینن. اگه عمومیش کنی، بقیه هم می‌تونن ببیننش و دنبالت کنن.")
                    .font(.ui(12)).foregroundStyle(Tokens.Colors.muted).lineSpacing(3)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            VStack(spacing: 6) {
                Button(action: open) {
                    Text("ببین").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.white)
                        .padding(.horizontal, 14).frame(height: 36)
                        .background(Capsule().fill(Tokens.Colors.lapis))
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("visibilityCardOpen")
                Button(action: close) {
                    Text("بعداً").font(.ui(12, weight: .bold)).foregroundStyle(Tokens.Colors.muted)
                        .frame(minWidth: 44, minHeight: 32)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("visibilityCardClose")
            }
        }
        .padding(EdgeInsets(top: 14, leading: 14, bottom: 10, trailing: 14))
        .meCard(shadow: 0.08)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("visibilityCard")
    }
}
