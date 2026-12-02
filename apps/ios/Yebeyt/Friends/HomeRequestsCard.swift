import SwiftUI

/// On the خونه tab, for a signed-in person with requests waiting: «<name> می‌خواد دوستت باشه» with «قبول» and «رد» for the
/// first two, and «همه‌ی درخواست‌ها» when there are more. Nothing shows when nobody asked.
struct HomeRequestsCard: View {
    @Environment(Session.self) private var session
    @Environment(MessagesCenter.self) private var center
    @Environment(AppModel.self) private var app
    @Environment(\.scenePhase) private var scenePhase
    @State private var pending: PendingFriendAction?

    /// How many requests the card shows; the rest are behind «همه‌ی درخواست‌ها».
    static let shown = 2

    var body: some View {
        let requests = center.requests
        Group {
            if session.isSignedIn, !requests.incoming.isEmpty {
                card(requests)
            }
        }
        .task(id: session.isSignedIn) { if session.isSignedIn { await requests.load() } }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active, session.isSignedIn { Task { await requests.load() } }
        }
        .askingBeforeFriendAction($pending) { if let line = await requests.perform($0.action, on: $0.username) { app.showToast(line) } }
    }

    private func card(_ requests: FriendRequestsModel) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(requests.incoming.prefix(Self.shown)) { request in
                row(request, requests)
                    .motionTransition(Motion.row)
            }
            if requests.incoming.count > Self.shown {
                NavigationLink(value: Destination.friendRequests) {
                    Text("همه‌ی درخواست‌ها").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.lapis)
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .accessibilityIdentifier("homeRequestsAll")
            }
        }
        .padding(.vertical, 6)
        .frame(maxWidth: .infinity)
        .background { RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 11, x: 0, y: 6) }
        .animation(Motion.bouncy, value: requests.incoming.map(\.username))
        .feedbackPrivate()
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("homeRequests")
    }

    private func row(_ request: FriendRequest, _ requests: FriendRequestsModel) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            NavigationLink(value: Destination.person(request.username)) {
                HStack(spacing: 12) {
                    FaceCircle(parts: request.avatar, size: 44)
                    Text("\(request.short.name) می‌خواد دوستت باشه").font(.ui(15, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                        .multilineTextAlignment(.leading)
                    Spacer(minLength: 0)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("homeRequest-\(request.username)")
            HStack(spacing: 8) {
                ForEach(Friendship.incoming.buttons, id: \.self) { action in
                    FriendButton(title: FriendCopy.title(action), quiet: action == .reject, busy: requests.pending.contains(request.username)) {
                        if action.asksFirst {
                            pending = PendingFriendAction(action: action, username: request.username)
                        } else {
                            Task { if let line = await requests.perform(action, on: request.username) { app.showToast(line) } }
                        }
                    }
                    .accessibilityIdentifier("home\(action == .accept ? "Accept" : "Reject")-\(request.username)")
                }
            }
        }
        .padding(.horizontal, 16).padding(.vertical, 8)
    }
}
