import SwiftUI

/// The فال دونفره in a chat. The result (`fal`, no sender) is a card with the couplet, «فال تو و سارا» and «ببین», which opens
/// that fal's result; the invitation (`fal_invite`) is a card with «بزن بریم», which takes the seat and opens the game
/// (for the one who sent it, «ببین» opens the game that waits). A fal already taken has no button on its invitation.
struct FalCardView: View {
    let message: ChatMessage
    let other: ChatPerson
    @Environment(AppModel.self) private var app
    @Environment(FriendGames.self) private var games
    @Environment(PoetryStore.self) private var store
    @State private var couplet: Couplet?
    /// «بزن بریم» counts here; each count joins the game (and ends with the card).
    @State private var joins = 0

    private var payload: MessagePayload? { message.payload }
    private var time: String { ChatTime.clock(message.createdAt) }
    private var person: PersonShort { PersonShort(username: other.username, displayName: other.displayName, avatar: other.avatar, canPlay: other.canPlay) }

    /// The result has no sender (it reads the same for both): it sits in the middle; the invitation sits at its sender's side.
    private var alignment: Alignment {
        guard payload?.event == "fal_invite" else { return .center }
        return message.fromMe ? .trailing : .leading
    }

    var body: some View {
        Group {
            switch payload?.event {
            case "fal": resultCard
            case "fal_invite": invitationCard
            default: EmptyView()
            }
        }
        .frame(maxWidth: .infinity, alignment: alignment)
        .task(id: payload?.path) {
            guard payload?.event == "fal", let path = payload?.path else { return }
            couplet = try? await store.poem(path: path).couplets.first
        }
        .task(id: payload?.gameId) {
            guard payload?.event == "fal_invite", let id = payload?.gameId, games.game(id)?.status != .done else { return }
            await games.load(id)
        }
        .task(id: joins) { await join() }
    }

    // MARK: The result

    private var resultCard: some View {
        VStack(alignment: .center, spacing: 6) {
            Text("\(time) · فال دونفره").font(.ui(12)).foregroundStyle(Tokens.Colors.muted)
            VStack(alignment: .leading, spacing: 8) {
                Text(PlayCopy.falTitle(with: other.name)).font(.title(20)).padding(.top, 3)
                if let couplet {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(TextNormalizer.plain(couplet.m1))
                        Text(TextNormalizer.plain(couplet.m2))
                    }
                    .font(.poem(15)).lineSpacing(4)
                    .padding(.horizontal, 12).padding(.vertical, 8)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(RoundedRectangle(cornerRadius: 14).fill(Tokens.Colors.white))
                }
                HStack {
                    Text("یه غزل برای هر دوتون").font(.ui(12))
                    Spacer(minLength: 8)
                    button("ببین", id: "falCardOpen-\(message.id)") {
                        guard let path = payload?.path else { return }
                        app.play(.fal(.result(path, day: TehranDay(date: message.createdAt))))
                    }
                }
            }
            .foregroundStyle(Tokens.Colors.ink)
            .padding(EdgeInsets(top: 12, leading: 14, bottom: 12, trailing: 14))
            .frame(width: 262)
            .sticker(fill: Tokens.Colors.amber, radius: 22, border: 5, shadow: ShadowToken(y: 3, blur: 24, opacity: 0.18))
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("falCard-\(message.id)")
        }
    }

    // MARK: The invitation

    private var invitationCard: some View {
        let mine = message.fromMe
        let id = payload?.gameId ?? ""
        let taken = games.game(id)?.status == .done
        let title = taken ? "فال دونفره با \(other.name) · باز شد" : mine ? PlayCopy.invited(game: "فال دونفره") : PlayCopy.invite(from: other.name, game: "فال دونفره")
        return VStack(alignment: mine ? .trailing : .leading, spacing: 6) {
            Text(mine ? "تو · \(time)" : "\(other.name) · \(time)").font(.ui(12)).foregroundStyle(Tokens.Colors.muted)
            HStack(spacing: 12) {
                Text(title).font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.ink).frame(maxWidth: .infinity, alignment: .leading)
                if !taken {
                    button(mine ? "ببین" : "بزن بریم", id: "falInviteGo-\(message.id)") { if mine { open(id) } else { joins += 1 } }
                }
            }
            .padding(14)
            .frame(width: 262)
            .sticker(fill: Tokens.Colors.white, radius: 22, border: 0, shadow: Tokens.Sticker.Shadow.card)
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("falInvite-\(message.id)")
        }
    }

    private func button(_ title: String, id: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title).font(.title(16)).foregroundStyle(Tokens.Colors.white)
                .padding(EdgeInsets(top: 7, leading: 13, bottom: 3, trailing: 13))
                .background(RoundedRectangle(cornerRadius: 12).fill(Tokens.Colors.lapis))
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier(id)
    }

    private func open(_ id: String) {
        app.play(.fal(.pair(FalPairStart(gameID: id, friend: person))))
    }

    /// «بزن بریم»: takes the seat, then opens the game; a refusal («یکی دیگه زودتر اومده») is a toast.
    private func join() async {
        guard joins > 0, let id = payload?.gameId else { return }
        if let line = await games.join(id) {
            app.showToast(line)
            return
        }
        open(id)
    }
}
