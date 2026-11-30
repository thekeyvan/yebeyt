import SwiftUI

/// A person of the feed's carousel (board `EmptyHomeFriends`): face, name, why, and «دنبال کن». A tap on the face or name opens their page.
struct SuggestionCard: View {
    let entry: SuggestionsModel.Entry
    var busy = false
    /// Follows (`true`) or stops following (`false`).
    let follow: (Bool) -> Void

    var body: some View {
        VStack(spacing: 6) {
            NavigationLink(value: Destination.person(entry.id)) {
                VStack(spacing: 4) {
                    FaceCircle(parts: entry.person.avatar, size: 58)
                    Text(entry.person.short.name).font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.ink).lineLimit(1)
                    Text(FollowCopy.line(entry.person.why)).font(.ui(11)).foregroundStyle(Tokens.Colors.muted)
                        .multilineTextAlignment(.center).lineLimit(2, reservesSpace: true)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("suggestion-\(entry.id)")
            FriendButton(title: FollowCopy.title(following: entry.following), quiet: entry.following, busy: busy) { follow(!entry.following) }
                .accessibilityIdentifier("suggestionFollow-\(entry.id)")
        }
        .padding(EdgeInsets(top: 14, leading: 12, bottom: 12, trailing: 12))
        .frame(width: 150)
        .background { RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 8, x: 0, y: 4) }
        .feedbackPrivate()
    }
}
