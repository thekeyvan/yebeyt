import SwiftUI

/// «<n> دوست»: my friends, with the same rows as the search.
struct FriendsScreen: View {
    @Environment(Session.self) private var session

    var body: some View {
        FriendsScreenBody(session: session)
    }
}

private struct FriendsScreenBody: View {
    @State private var model: FriendsListModel
    @Environment(BlockedPeople.self) private var blocked
    @Environment(MessagesCenter.self) private var messages
    /// «دوباره» on a failed load counts here; each count loads again (and ends with the screen).
    @State private var retries = 0

    init(session: Session) {
        _model = State(initialValue: FriendsListModel(session: session))
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 14) {
                content
            }
            .padding(.horizontal, 18)
            .padding(.top, 6)
            .padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .stickyHeader { ScreenHeader(title: "دوستا") }
        .dottedPaper()
        .toolbar(.hidden, for: .navigationBar)
        .task(id: retries) { await model.load() }
        .onChange(of: messages.friendsRevision) { Task { await model.reload() } }
    }

    @ViewBuilder private var content: some View {
        switch model.phase {
        case .loading:
            ProgressView().frame(maxWidth: .infinity).padding(.top, 24)
        case .failed(let message):
            LoadFailed(offline: model.failedOffline, message: message, offlineMessage: OfflineState.line("دوستات")) { retries += 1 }
        case .loaded where blocked.visible(model.people).isEmpty:
            Text("هنوز دوستی نداری. از «پیدا کردن دوست» شروع کن.")
                .font(.ui(14)).foregroundStyle(Tokens.Colors.muted).multilineTextAlignment(.center)
                .frame(maxWidth: .infinity).padding(.top, 32)
                .accessibilityIdentifier("noFriends")
        case .loaded:
            PeopleCard {
                let visible = blocked.visible(model.people)
                ForEach(visible, id: \.username) { person in
                    PersonRow(person: person)
                    .onAppear { if person.username == visible.last?.username { Task { await model.loadMore(hiding: blocked) } } }
                }
            }
        }
    }
}
