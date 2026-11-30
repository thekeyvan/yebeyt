import SwiftUI

/// «پیام‌ها» on the fal's card: the friends to send the couplet to. The couplet goes as a message (a couplet card, with no
/// name and no wish), without leaving the fal; an account is asked for before this opens (`AccountGate`).
struct FalSendSheet: View {
    @Environment(Session.self) private var session
    @Environment(MessagesCenter.self) private var messages
    @Environment(\.dismiss) private var dismiss
    let key: String
    /// Told the line to show once the sheet has closed.
    let done: (String) -> Void
    @State private var friends: [ChatPerson] = []
    @State private var loading = true
    @State private var sending: String?
    @State private var failure: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("به کی بفرستم؟").font(.title(26)).foregroundStyle(Tokens.Colors.ink).accessibilityAddTraits(.isHeader).padding(.top, 8)
            if let failure { Text(failure).font(.ui(13)).foregroundStyle(Tokens.Colors.fire).accessibilityIdentifier("falSendFailure") }
            if friends.isEmpty, !loading {
                Text("هنوز دوستی نداری که بشه براش فرستاد.").font(.ui(14)).foregroundStyle(Tokens.Colors.muted)
            }
            ScrollView {
                LazyVStack(spacing: 8) {
                    ForEach(friends, id: \.username) { person in
                        Button { Task { await send(to: person) } } label: {
                            HStack(spacing: 12) {
                                Face(parts: person.avatar, size: 44, border: 3)
                                Text(person.name).font(.ui(15, weight: .medium)).foregroundStyle(Tokens.Colors.ink)
                                Spacer(minLength: 0)
                            }
                            .padding(10)
                            .background(RoundedRectangle(cornerRadius: 18).fill(Tokens.Colors.white))
                            .opacity(sending == nil || sending == person.username ? 1 : 0.5)
                        }
                        .buttonStyle(.plain)
                        .disabled(sending != nil)
                        .accessibilityIdentifier("falSendTo-\(person.username)")
                    }
                }
                .padding(.bottom, 24)
            }
            .scrollIndicators(.hidden)
        }
        .padding(.horizontal, 18)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .dottedPaper()
        .presentationDetents([.medium, .large])
        .stickerSheet(white: false)
        .task { await load() }
    }

    private func load() async {
        defer { loading = false }
        var found: [ChatPerson] = []
        var next: String?
        repeat {
            guard let page = try? await session.authorized({ try await session.api.friends(cursor: next, token: $0) }) else { break }
            found += page.items.map { ChatPerson(username: $0.username, displayName: $0.displayName, avatar: $0.avatar, online: nil) }
            next = page.nextCursor
        } while next != nil
        friends = found
    }

    private func send(to person: ChatPerson) async {
        sending = person.username
        failure = nil
        if let line = await messages.sendCouplet(key: key, to: person.username) {
            failure = line
            sending = nil
            return
        }
        dismiss()
        done("برای \(person.name) فرستاده شد")
    }
}
