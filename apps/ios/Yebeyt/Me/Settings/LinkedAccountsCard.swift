import SwiftUI

/// «حساب‌های وصل» in the settings: one row for Apple and one for Google, each with its address and «وصل کن» or «جدا کن».
/// The questions (the unlink confirmation, the 409 sheet) are asked by `SettingsScreen`, which owns `linked`.
struct LinkedAccountsCard: View {
    static let scrollID = "linked"

    @Environment(AppModel.self) private var model
    @Environment(Session.self) private var session
    @Environment(AccountModel.self) private var account
    let linked: LinkedAccounts
    /// «جدا کن» was pressed for this provider.
    var askToUnlink: (AuthProvider) -> Void = { _ in }

    var body: some View {
        if session.isSignedIn, linked.items != nil {
            VStack(alignment: .leading, spacing: 0) {
                Text(LinkedAccounts.title).font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.lapis).padding(.top, 4)
                    .accessibilityAddTraits(.isHeader)
                ForEach(Array(linked.rows.enumerated()), id: \.element.provider) { index, row in
                    if index > 0 { Tokens.Colors.chipBorder.frame(height: 1) }
                    rowView(row)
                }
            }
            .padding(EdgeInsets(top: 10, leading: 16, bottom: 4, trailing: 16))
            .frame(maxWidth: .infinity, alignment: .leading)
            .meCard()
        }
    }

    private func rowView(_ row: LinkedAccounts.Row) -> some View {
        let name = LinkedAccounts.name(row.provider)
        let id = row.provider == .apple ? "Apple" : "Google"
        return HStack(spacing: 8) {
            Text(name).font(.ui(14, weight: .medium)).foregroundStyle(Tokens.Colors.ink)
            Spacer(minLength: 8)
            if let email = row.email {
                Text(email).font(.ui(13)).foregroundStyle(Tokens.Colors.muted).lineLimit(1).truncationMode(.middle)
                    .feedbackPrivate()
                    .environment(\.layoutDirection, email == NewsChoice.hiddenEmail || email == LinkedAccounts.noEmail ? .rightToLeft : .leftToRight)
            }
            if !row.isLinked {
                Button { link(row.provider) } label: {
                    Text("وصل کن").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.lapis)
                        .padding(.horizontal, 6).frame(minHeight: 44).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(linked.isBusy || account.isSigningIn)
                .accessibilityIdentifier("link\(id)")
            } else if linked.canUnlink {
                Button { askToUnlink(row.provider) } label: {
                    Text("جدا کن").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.fire)
                        .padding(.horizontal, 6).frame(minHeight: 44).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(linked.isBusy)
                .accessibilityIdentifier("unlink\(id)")
            }
        }
        .padding(.vertical, 2)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("linkedRow\(id)")
    }

    private func link(_ provider: AuthProvider) {
        Task {
            if let failure = await linked.link(provider, account: account) { model.showToast(failure) }
        }
    }
}

#if DEBUG
/// `-beytRoute linked`: scrolls the settings to the card once it is there.
struct ScrollsToLinked: ViewModifier {
    let enabled: Bool

    func body(content: Content) -> some View {
        ScrollViewReader { proxy in
            content.task {
                guard enabled else { return }
                try? await Task.sleep(for: .milliseconds(600))
                proxy.scrollTo(LinkedAccountsCard.scrollID, anchor: .top)
            }
        }
    }
}
#endif
