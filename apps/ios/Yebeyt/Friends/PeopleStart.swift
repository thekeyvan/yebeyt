import SwiftUI

/// What «پیدا کردن دوست» shows while the field is empty (board `PeopleStart`): the people it suggests to follow, and a row to
/// send the invite link, under the lapis card that opens «از مخاطبات».
struct PeopleStart: View {
    let model: SuggestionsModel
    @Binding var toast: String?
    @Environment(AppModel.self) private var app

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            contactsCard
            if !model.entries.isEmpty { suggested }
            inviteRow
        }
    }

    private var contactsCard: some View {
        NavigationLink(value: Destination.contacts(fromPeople: true)) {
            HStack(spacing: 12) {
                Circle().fill(Tokens.Colors.white).frame(width: 52, height: 52)
                    .overlay { ArtGlyph(path: ArtIcon.users, size: 24, color: Tokens.Colors.lapis, width: 2.2) }
                VStack(alignment: .leading, spacing: 2) {
                    Text("دوستاتو از مخاطبات پیدا کن").font(.title(19)).foregroundStyle(Tokens.Colors.white)
                    Text("با ایمیل‌هاشون؛ شماره‌ها رو نگاه نمی‌کنیم").font(.ui(12)).foregroundStyle(Tokens.Colors.white.opacity(0.85))
                }
                Spacer(minLength: 0)
                Text("ببین").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.lapis)
                    .padding(.horizontal, 16).frame(height: 36)
                    .background(Capsule().fill(Tokens.Colors.white))
            }
            .padding(.horizontal, 14).padding(.vertical, 14)
            .background { RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.lapis).shadow(color: Tokens.Colors.lapis.opacity(0.3), radius: 11, x: 0, y: 6) }
            .overlay { RoundedRectangle(cornerRadius: 24).strokeBorder(Tokens.Colors.white, lineWidth: 3) }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("peopleContacts")
    }

    private var suggested: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("شاید بخوای دنبالشون کنی").font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                .padding(.horizontal, 16).padding(.top, 14).padding(.bottom, 4)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("peopleStart")
            ForEach(model.entries) { entry in
                HStack(spacing: 12) {
                    NavigationLink(value: Destination.person(entry.id)) {
                        HStack(spacing: 12) {
                            FaceCircle(parts: entry.person.avatar, size: 48)
                            VStack(alignment: .leading, spacing: 0) {
                                Text(entry.person.short.name).font(.ui(15, weight: .bold)).foregroundStyle(Tokens.Colors.ink).lineLimit(1)
                                Text(FollowCopy.line(entry.person.why)).font(.ui(12)).foregroundStyle(Tokens.Colors.muted).lineLimit(1)
                            }
                            Spacer(minLength: 0)
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("suggestion-\(entry.id)")
                    FriendButton(title: FollowCopy.title(following: entry.following), quiet: entry.following, busy: model.pending.contains(entry.id)) {
                        Task { toast = await model.setFollowing(!entry.following, username: entry.id) }
                    }
                    .accessibilityIdentifier("suggestionFollow-\(entry.id)")
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
        }
        .padding(.bottom, 6)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background { RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 11, x: 0, y: 6) }
        .feedbackPrivate()
    }

    private var inviteRow: some View {
        Button { app.openInvite() } label: {
            HStack(spacing: 10) {
                ArtGlyph(path: ArtIcon.link, size: 20, color: Tokens.Colors.lapis)
                Text("دوستت هنوز نیومده؟ لینک دعوت بفرست").font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 16).frame(height: 56)
            .overlay { RoundedRectangle(cornerRadius: 24).strokeBorder(Color(hex: 0xC9C5D3), style: StrokeStyle(lineWidth: 3, dash: [8, 6])) }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("peopleInvite")
    }
}
