import SwiftUI

/// `FalFriend`: who to take the fal with. My friends who can play, one chosen with «دعوت کن» (the game is made for them and
/// they get the invitation in the chat), and for someone without the app a link game to share. A guest is asked for an
/// account before this opens (`AccountGate`, by the intro's button).
struct FalFriendScreen: View {
    @Environment(FriendGames.self) private var games
    let close: () -> Void
    /// «دعوت کن»: the friend to play with.
    let invite: (PersonShort) -> Void
    /// «منتظرش می‌مونم»: the game made for the link.
    let wait: (FriendGame) -> Void
    @State private var model: FalFriendModel
    @State private var linkGame: FriendGame?
    @State private var showsLink = false
    @State private var making = false
    @State private var retries = 0
    @State private var toast: String?

    init(session: Session, close: @escaping () -> Void, invite: @escaping (PersonShort) -> Void, wait: @escaping (FriendGame) -> Void) {
        _model = State(initialValue: FalFriendModel(session: session))
        self.close = close
        self.invite = invite
        self.wait = wait
    }

    var body: some View {
        VStack(spacing: 14) {
            FalBar(title: "فال با یه دوست", subtitle: "یه نیت مشترک، یه غزل برای هر دو", close: close).padding(.top, 8)
            ScrollView {
                VStack(spacing: 14) {
                    intro
                    list
                    linkBlock
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 12)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            bottom
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .toast($toast)
        .task(id: retries) { await model.load() }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("falFriend")
    }

    private var intro: some View {
        HStack(spacing: 12) {
            NabatSticker(height: 70).accessibilityHidden(true)
            Text("با دوستت یه نیت مشترک بکنید. وقتی هر دو انگشتتون رو نگه دارید، دیوان برای هر دوتون با هم باز می‌شه.")
                .font(.ui(13)).lineSpacing(6).foregroundStyle(Color(hex: 0x4A4660))
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(14)
        .background(RoundedRectangle(cornerRadius: 22).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.06), radius: 4, y: 2))
    }

    // MARK: The friends

    @ViewBuilder private var list: some View {
        switch model.phase {
        case .loading:
            ProgressView().tint(Tokens.Colors.lapis).frame(maxWidth: .infinity).padding(.top, 24)
        case .failed(let message):
            LoadFailed(offline: model.failedOffline, message: message, offlineMessage: OfflineState.line("دوستات")) { retries += 1 }
        case .loaded where model.people.isEmpty:
            EmptyCard(title: "هنوز دوستی نداری که بشه باهاش فال گرفت", message: "لینک رو بفرست. دوستت بدون اپ هم می‌تونه بیاد.")
        case .loaded:
            search
            let people = model.visible
            if people.isEmpty {
                Text("کسی با این اسم بین دوستات نیست.").font(.ui(13)).foregroundStyle(Tokens.Colors.muted).padding(.top, 8)
            } else {
                LazyVStack(spacing: 0) {
                    ForEach(people, id: \.username) { person in
                        row(person, last: person.username == people.last?.username)
                            .onAppear { if person.username == people.last?.username { Task { await model.loadMore() } } }
                    }
                }
                .padding(.horizontal, 14).padding(.vertical, 6)
                .background(RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.06), radius: 6, y: 3))
            }
        }
    }

    private var search: some View {
        HStack(spacing: 10) {
            LineIcon(shape: SVGShape(d: ArtIcon.search), size: 18, lineWidth: 2.2, fill: nil).foregroundStyle(Color(hex: 0x4A4660))
            TextField("", text: $model.query, prompt: Text("بین دوستات بگرد").foregroundStyle(Color(hex: 0x8A8698)))
                .font(.ui(14)).foregroundStyle(Tokens.Colors.ink)
                .textInputAutocapitalization(.never).autocorrectionDisabled()
                .feedbackPrivate()
                .accessibilityIdentifier("falFriendSearch")
        }
        .padding(.horizontal, 16).frame(height: 46)
        .background(RoundedRectangle(cornerRadius: 16).fill(Tokens.Colors.white))
    }

    private func row(_ person: PersonShort, last: Bool) -> some View {
        let on = model.selected == person.username
        return Button { model.toggle(person.username) } label: {
            HStack(spacing: 12) {
                Face(parts: person.avatar, size: 48, border: 3)
                VStack(alignment: .leading, spacing: 0) {
                    Text(person.name).font(.ui(15, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                    Text("@\(person.username)").font(.ui(12)).foregroundStyle(Color(hex: 0x8A8698)).environment(\.layoutDirection, .leftToRight)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                mark(on)
            }
            .padding(.horizontal, 4).padding(.vertical, 10)
            .contentShape(Rectangle())
            .overlay(alignment: .bottom) {
                if !last { Rectangle().stroke(Color(hex: 0xECE9F1), style: StrokeStyle(lineWidth: 2, dash: [4, 3])).frame(height: 2) }
            }
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(person.name)
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
        .accessibilityIdentifier("falFriend-\(person.username)")
    }

    @ViewBuilder private func mark(_ on: Bool) -> some View {
        if on {
            LineIcon(shape: CheckIcon(), size: 14, lineWidth: 3.4, fill: nil).foregroundStyle(Tokens.Colors.white)
                .frame(width: 28, height: 28)
                .background(Circle().fill(Tokens.Colors.lapis))
                .overlay(Circle().strokeBorder(Tokens.Colors.white, lineWidth: 3))
                .shadow(color: Tokens.Colors.ink.opacity(0.18), radius: 3, y: 1)
        } else {
            Circle().strokeBorder(Tokens.Colors.trackLight, lineWidth: 3).frame(width: 28, height: 28)
        }
    }

    // MARK: The link

    private var linkBlock: some View {
        VStack(spacing: 10) {
            Button { showsLink.toggle() } label: {
                HStack(spacing: 6) {
                    LineIcon(shape: LinkIcon(), size: 18, lineWidth: 2.2, fill: nil)
                    Text("دوستت اپ رو نداره؟ لینک بفرست").font(.ui(14, weight: .bold))
                }
                .foregroundStyle(Tokens.Colors.lapis)
                .frame(minHeight: 36)
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("falLink")
            if showsLink {
                ShareRow(style: .compact, prepare: prepareShare, copied: { toast = "کپی شد" })
                if let linkGame {
                    Button { wait(linkGame) } label: {
                        Text("منتظرش می‌مونم").font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.lapis).frame(minHeight: 32)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("falWaitLink")
                }
            }
        }
    }

    /// A tap on a way to share makes the game first (the link has its code); the next taps share the same one.
    private func prepareShare() async -> SharePayload? {
        guard !making else { return nil }
        making = true
        defer { making = false }
        do {
            let game: FriendGame
            if let made = linkGame { game = made } else { game = try await games.createFal(with: nil) }
            linkGame = game
            let url = "https://\(PlayCopy.gameLink(game.code))"
            return SharePayload(text: PlayCopy.falShare(url: url), url: url)
        } catch let error as APIError {
            toast = PlayCopy.gameError(error)
            return nil
        } catch {
            return nil
        }
    }

    // MARK: Invite

    private var bottom: some View {
        VStack(spacing: 10) {
            Button("دعوت کن") { if let friend = model.chosen { invite(friend) } }
                .buttonStyle(GameBigButtonStyle(height: 62, border: 4, fontSize: 20))
                .disabled(model.chosen == nil)
                .opacity(model.chosen == nil ? 0.5 : 1)
                .accessibilityIdentifier("falInvite")
            Text("فال با دوست حساب لازم داره.").font(.ui(12)).foregroundStyle(Color(hex: 0x8A8698))
        }
        .padding(.horizontal, 20).padding(.bottom, 30).padding(.top, 4)
    }
}
