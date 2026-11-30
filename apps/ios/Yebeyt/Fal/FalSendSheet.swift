import SwiftUI

/// «پیام‌ها» on the fal's card: the friends to send the couplet to (the same list as «دوستا», without the people I blocked). The
/// couplet goes as a message (a couplet card, with no name and no wish), without leaving the fal; an account is asked for
/// before this opens (`AccountGate`). A list that did not come says so as the other screens do (`LoadFailed`).
struct FalSendSheet: View {
    @Environment(MessagesCenter.self) private var messages
    @Environment(BlockedPeople.self) private var blocked
    @Environment(\.dismiss) private var dismiss
    let key: String
    /// Told the line to show once the sheet has closed.
    let done: (String) -> Void
    @State private var model: FriendsListModel
    @State private var retries = 0
    @State private var sending: String?
    @State private var failure: String?

    init(session: Session, key: String, done: @escaping (String) -> Void) {
        _model = State(initialValue: FriendsListModel(session: session))
        self.key = key
        self.done = done
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("به کی بفرستم؟").font(.title(26)).foregroundStyle(Tokens.Colors.ink).accessibilityAddTraits(.isHeader).padding(.top, 8)
            if let failure { Text(failure).font(.ui(13)).foregroundStyle(Tokens.Colors.fire).accessibilityIdentifier("falSendFailure") }
            content
        }
        .padding(.horizontal, 18)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .dottedPaper()
        .presentationDetents([.medium, .large])
        .stickerSheet(white: false)
        .task(id: retries) { await model.load() }
    }

    @ViewBuilder private var content: some View {
        let people = blocked.visible(model.people)
        switch model.phase {
        case .loading:
            ProgressView().frame(maxWidth: .infinity).padding(.top, 24)
        case .failed(let message):
            LoadFailed(offline: model.failedOffline, message: message, offlineMessage: OfflineState.line("دوستات")) { retries += 1 }
        case .loaded where people.isEmpty:
            Text("هنوز دوستی نداری که بشه براش فرستاد.").font(.ui(14)).foregroundStyle(Tokens.Colors.muted)
        case .loaded:
            ScrollView {
                LazyVStack(spacing: 8) {
                    ForEach(people, id: \.username) { person in
                        Button { Task { await send(to: person) } } label: {
                            HStack(spacing: 12) {
                                Face(parts: person.avatar, size: 44, border: 3)
                                Text(person.displayName ?? person.username).font(.ui(15, weight: .medium)).foregroundStyle(Tokens.Colors.ink)
                                Spacer(minLength: 0)
                            }
                            .padding(10)
                            .background(RoundedRectangle(cornerRadius: 18).fill(Tokens.Colors.white))
                            .opacity(sending == nil || sending == person.username ? 1 : 0.5)
                        }
                        .buttonStyle(.plain)
                        .disabled(sending != nil)
                        .onAppear { if person.username == people.last?.username { Task { await model.loadMore(hiding: blocked) } } }
                        .accessibilityIdentifier("falSendTo-\(person.username)")
                    }
                }
                .padding(.bottom, 24)
            }
            .scrollIndicators(.hidden)
        }
    }

    private func send(to person: FoundPerson) async {
        sending = person.username
        failure = nil
        if let line = await messages.sendCouplet(key: key, to: person.username) {
            failure = line
            sending = nil
            return
        }
        dismiss()
        done("برای \(person.displayName ?? person.username) فرستاده شد")
    }
}
