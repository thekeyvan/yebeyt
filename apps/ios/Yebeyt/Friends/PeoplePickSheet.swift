import SwiftUI

/// The people search of «پیدا کردن دوست» in a mode for choosing someone, as a sheet: «پیام تازه» opens the chat with them,
/// the game lobby and the challenge card add them to the people to invite. `choose` returns the line to show when it
/// failed; nil closes the sheet. `invite` leaves out who can't play («یه بیت»).
struct PeoplePickSheet: View {
    @Environment(Session.self) private var session
    let title: String
    var invite = false
    var friendsOnly = false
    let choose: @MainActor (FoundPerson) async -> String?

    var body: some View {
        Inner(session: session, title: title, invite: invite, friendsOnly: friendsOnly, choose: choose)
    }

    private struct Inner: View {
        @Environment(\.dismiss) private var dismiss
        let title: String
        let choose: @MainActor (FoundPerson) async -> String?
        @State private var model: PeopleSearchModel
        @State private var text = ""
        @State private var toast: String?
        @FocusState private var focused: Bool

        init(session: Session, title: String, invite: Bool, friendsOnly: Bool, choose: @escaping @MainActor (FoundPerson) async -> String?) {
            _model = State(initialValue: PeopleSearchModel(session: session, playableOnly: invite, friendsOnly: friendsOnly))
            self.title = title
            self.choose = choose
        }

        var body: some View {
            VStack(alignment: .leading, spacing: 14) {
                Text(title).font(.title(26)).foregroundStyle(Tokens.Colors.ink).accessibilityAddTraits(.isHeader).padding(.top, 8)
                ScrollView {
                    PeopleSearchSection(model: model, text: $text, opens: false, toast: $toast, focus: $focused, pick: pick)
                        .padding(.bottom, 24)
                }
                .scrollIndicators(.hidden)
                .dismissesKeyboard()
            }
            .padding(.horizontal, 18)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .dottedPaper()
            .toast($toast)
            .presentationDetents([.large])
            .stickerSheet(white: false)
            .task { focused = true }
        }

        private func pick(_ person: FoundPerson) {
            Task {
                if let line = await choose(person) { toast = line } else { dismiss() }
            }
        }
    }
}

/// «پیام تازه»: my friends only; a tap opens the chat with the person.
struct NewChatSheet: View {
    @Environment(MessagesCenter.self) private var center

    var body: some View {
        PeoplePickSheet(title: "پیام تازه", friendsOnly: true) { await center.openChat(username: $0.username) }
    }
}
