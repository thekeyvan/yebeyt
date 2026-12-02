import SwiftUI

/// «پیام تازه»: my friends (the server closes a chat to anyone else), all of them listed before anything is typed and
/// filtered here as the person types; a tap opens the chat with them.
struct NewChatSheet: View {
    @Environment(Session.self) private var session

    var body: some View {
        Inner(session: session)
    }

    private struct Inner: View {
        @Environment(\.dismiss) private var dismiss
        @Environment(MessagesCenter.self) private var center
        @Environment(BlockedPeople.self) private var blocked
        @State private var model: FriendsListModel
        @State private var text = ""
        @State private var toast: String?
        @State private var retries = 0

        init(session: Session) {
            _model = State(initialValue: FriendsListModel(session: session))
        }

        var body: some View {
            VStack(alignment: .leading, spacing: 14) {
                Text("پیام تازه").font(.title(26)).foregroundStyle(Tokens.Colors.ink).accessibilityAddTraits(.isHeader).padding(.top, 8)
                SearchBox(text: $text, placeholder: "دوست‌هات…", style: .round)
                    .environment(\.layoutDirection, .rightToLeft)
                    .accessibilityIdentifier("peopleSearch")
                ScrollView {
                    content.padding(.bottom, 24)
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
            .task(id: retries) { await model.loadAll(hiding: blocked) }
        }

        @ViewBuilder private var content: some View {
            switch model.phase {
            case .loading:
                ProgressView().frame(maxWidth: .infinity).padding(.top, 24)
            case .failed(let message):
                LoadFailed(offline: model.failedOffline, message: message, offlineMessage: OfflineState.line("دوستات")) { retries += 1 }
            case .loaded:
                let friends = blocked.visible(model.people)
                let shown = FriendsListModel.matching(friends, text)
                if friends.isEmpty {
                    Text("هنوز دوستی نداری؛ اول دوستی بخواه، بعد می‌تونی بهش پیام بدی.")
                        .font(.ui(14)).foregroundStyle(Tokens.Colors.muted).multilineTextAlignment(.center)
                        .frame(maxWidth: .infinity).padding(.top, 40)
                } else if shown.isEmpty {
                    NothingFound()
                } else {
                    PeopleCard {
                        ForEach(shown, id: \.username) { person in
                            PersonRow(person: person, opens: false, pick: pick)
                        }
                    }
                }
            }
        }

        private func pick(_ person: FoundPerson) {
            Task {
                if let line = await center.openChat(username: person.username) { toast = line } else { dismiss() }
            }
        }
    }
}
