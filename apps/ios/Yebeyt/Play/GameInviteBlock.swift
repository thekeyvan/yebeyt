import SwiftUI

/// What a مشاعره or رودررو that waits for the second player shows to find one: three of my friends with «دعوت» (the game's card
/// goes to their chat, and the row says «دعوت شد»), «بیشتر» for anybody else, and the link to share. The link is made already.
struct GameInviteBlock: View {
    let game: FriendGame
    @Environment(FriendGames.self) private var games
    @Environment(Session.self) private var session

    var body: some View {
        Inner(game: game, model: GameInviteModel(gameID: game.id, games: games, session: session))
    }

    private struct Inner: View {
        let game: FriendGame
        @State private var model: GameInviteModel
        @State private var picking = false
        @State private var toast: String?

        init(game: FriendGame, model: GameInviteModel) {
            self.game = game
            _model = State(initialValue: model)
        }

        var body: some View {
            VStack(alignment: .leading, spacing: 12) {
                Text("کی رو دعوت کنی؟").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                ScrollView(.horizontal) {
                    HStack(alignment: .top, spacing: 14) {
                        ForEach(model.people, id: \.username) { person in tile(person) }
                        more
                    }
                    .padding(.vertical, 2)
                }
                .scrollIndicators(.hidden)
                Rectangle().fill(Color.clear).frame(height: 1)
                    .overlay(Rectangle().stroke(Color(hex: 0xE6E1D6), style: StrokeStyle(lineWidth: 1, dash: [3, 3])))
                Text("اپ رو نداره؟ لینک بفرست").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                ShareRow(style: .compact, prepare: { SharePayload(text: PlayCopy.gameShare(game: (game.kind == .duel ? GameKind.duel : .mosh).name, url: url), url: url) }, copied: { toast = "کپی شد" })
            }
            .padding(EdgeInsets(top: 14, leading: 16, bottom: 14, trailing: 16))
            .background(RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 6, x: 0, y: 3))
            .toast($toast)
            .sheet(isPresented: $picking) {
                PeoplePickSheet(title: "کی رو دعوت کنی؟", invite: true) { person in await model.add(person) }
            }
            .task { await model.load() }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("gameInvite")
        }

        private var url: String { "https://\(PlayCopy.gameLink(game.code))" }

        private func tile(_ person: PersonShort) -> some View {
            let state = model.state(person.username)
            return VStack(spacing: 4) {
                FaceCircle(parts: person.avatar, size: 50)
                Text(person.name).font(.ui(12, weight: .medium)).foregroundStyle(Tokens.Colors.ink).lineLimit(1)
                Button {
                    Task { if let line = await model.invite(person.username) { toast = line } }
                } label: {
                    Text(state == .invited ? "دعوت شد" : "دعوت").font(.ui(12, weight: .bold))
                        .foregroundStyle(state == .invited ? Tokens.Colors.muted : Tokens.Colors.white)
                        .padding(.horizontal, 10).frame(minHeight: 28)
                        .background(Capsule().fill(state == .invited ? Color(hex: 0xECE9F1) : Tokens.Colors.lapis))
                }
                .buttonStyle(.plain)
                .disabled(state != .idle)
                .accessibilityIdentifier("invite-\(person.username)")
            }
            .frame(width: 64)
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("invitePerson-\(person.username)")
        }

        private var more: some View {
            Button { picking = true } label: {
                VStack(spacing: 4) {
                    Text("+").font(.ui(22)).foregroundStyle(Tokens.Colors.muted)
                        .frame(width: 50, height: 50)
                        .overlay(Circle().strokeBorder(Color(hex: 0xB9B4C6), style: StrokeStyle(lineWidth: 2, dash: [4, 3])))
                    Text("بیشتر").font(.ui(12)).foregroundStyle(Tokens.Colors.muted)
                }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("inviteMore")
        }
    }
}
