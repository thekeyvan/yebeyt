import SwiftUI

/// The sheet of a 409 `identity_in_use`: this sign-in is another account's, and how to get out of it.
struct LinkConflictSheet: View {
    let conflict: LinkedAccounts.Conflict
    let close: () -> Void

    var body: some View {
        VStack(spacing: 16) {
            Text(LinkConflictCopy.title)
                .font(.title(24)).foregroundStyle(Tokens.Colors.ink).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("linkConflictTitle")
            Text(LinkConflictCopy.message(provider: conflict.provider, username: conflict.username))
                .font(.ui(14)).foregroundStyle(Tokens.Colors.muted).multilineTextAlignment(.center).lineSpacing(3)
                .fixedSize(horizontal: false, vertical: true)
                .feedbackPrivate()
                .accessibilityIdentifier("linkConflictMessage")
            Button(action: close) {
                Text(LinkConflictCopy.ok).frame(maxWidth: .infinity)
            }
            .buttonStyle(.sticker(.secondary))
            .accessibilityIdentifier("linkConflictOk")
        }
        .padding(EdgeInsets(top: 28, leading: 22, bottom: 16, trailing: 22))
        .frame(maxWidth: .infinity)
        .fitsSheetHeight()
        .stickerSheet()
        .environment(\.layoutDirection, .rightToLeft)
    }
}
