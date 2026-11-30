import SwiftUI

/// Another person's page (boards `PersonPublic` and `PersonPrivate`): a card with face, name, @username, «<n> دوست», the
/// league and favourite poets, «دنبال کن» and the button of the friendship («دوستی بخواه», «درخواست فرستادی», «قبول» with «رد»,
/// or the chip «دوستین») and «پیام بده», then the tabs پسندیده‌ها · معماها · نشان‌ها; for a private page only the lock card.
/// A ⋯ menu has «حذف از دوستا» (for a friend), «بلاک» and «گزارش».
struct PersonScreen: View {
    @Environment(Session.self) private var session
    @Environment(MessagesCenter.self) private var center
    let username: String

    var body: some View {
        PersonScreenBody(username: username, session: session, center: center)
    }
}

private struct PersonScreenBody: View {
    @Environment(AppModel.self) private var app
    @Environment(MessagesCenter.self) private var messages
    @Environment(\.dismiss) private var dismiss
    @Environment(BlockedPeople.self) private var blocked
    @Environment(Library.self) private var library
    @State private var model: PersonModel
    @State private var confirmingBlock = false
    /// «دوباره» on a failed load counts here; each count loads again (and ends with the screen).
    @State private var retries = 0
    @State private var confirmingUnfriend = false
    @State private var pendingFriendAction: PendingFriendAction?
    @State private var reporting = false

    init(username: String, session: Session, center: MessagesCenter) {
        _model = State(initialValue: PersonModel(username: username, session: session, center: center))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                switch model.phase {
                case .loading:
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 40)
                case .notFound:
                    NotFoundState(title: "این آدم پیدا نشد").padding(.top, 24)
                        .accessibilityIdentifier("personNotFound")
                case .failed(let message):
                    LoadFailed(offline: model.failedOffline, message: message, offlineMessage: OfflineState.line("این صفحه", comes: "باز نمی‌شه")) { retries += 1 }
                case .loaded:
                    if let profile = model.profile { page(profile) }
                }
            }
            .padding(.horizontal, 18)
            .padding(.top, 6)
            .padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .stickyHeader { topBar }
        .dottedPaper()
        .toolbar(.hidden, for: .navigationBar)
        .toast(Binding(get: { model.toast }, set: { model.toast = $0 }))
        .task(id: retries) { await model.load() }
        .onChange(of: messages.friendsRevision) { Task { await model.load() } }
        .sheet(isPresented: $confirmingBlock) {
            ConfirmSheet(
                title: "\(model.name) بلاک بشه؟", message: "دیگه نمی‌تونه بهت پیام بده یا درخواست دوستی بفرسته.", confirm: "بلاک کن",
                prefix: "block", isPresented: $confirmingBlock
            ) {
                if await model.block() {
                    blocked.add(model.username)
                    dismiss()
                }
            }
        }
        .sheet(isPresented: $confirmingUnfriend) {
            ConfirmSheet(
                title: FriendCopy.confirmUnfriend(name: model.name), message: nil, confirm: FriendCopy.confirmUnfriendButton,
                prefix: "unfriend", isPresented: $confirmingUnfriend
            ) { await model.perform(.unfriend) }
        }
        .askingBeforeFriendAction($pendingFriendAction) { await model.perform($0.action) }
        .sheet(isPresented: $reporting) {
            ReportSheet(name: model.name, isPresented: $reporting) { reason, note in await model.report(reason, note: note) }
        }
    }

    private var topBar: some View {
        HStack {
            BackButton()
            Spacer(minLength: 0)
            Menu {
                if model.friendship == .friends {
                    Button(FriendCopy.title(.unfriend)) { confirmingUnfriend = true }.accessibilityIdentifier("unfriendItem")
                }
                Button("بلاک") { confirmingBlock = true }.accessibilityIdentifier("blockItem")
                Button("گزارش") { reporting = true }.accessibilityIdentifier("reportItem")
            } label: {
                HStack(spacing: 3) {
                    ForEach(0..<3, id: \.self) { _ in Circle().fill(Tokens.Colors.ink).frame(width: 4.5, height: 4.5) }
                }
                .frame(width: 44, height: 44)
                .background(Circle().fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.16), radius: 4, x: 0, y: 2))
            }
            .accessibilityLabel("بیشتر")
            .accessibilityIdentifier("personMenu")
        }
    }

    /// The card (face, name, chips, the buttons), then what they show; or, for a page I can't see, the lock.
    private func page(_ profile: PublicProfile) -> some View {
        VStack(alignment: .leading, spacing: 18) {
            card(profile)
            if profile.canSeeActivity { PersonTabs(model: model, profile: profile) } else { lock(profile) }
        }
    }

    private func card(_ profile: PublicProfile) -> some View {
        VStack(spacing: 8) {
            AvatarView(parts: profile.avatar ?? .standard)
                .padding(4)
                .background(Circle().fill(Tokens.Colors.white).stickerShadow(ShadowToken(y: 4, blur: 14, opacity: 0.18)))
                .frame(width: 104, height: 104)
                .accessibilityHidden(true)
            Text(profile.short.name).font(.title(28)).foregroundStyle(Tokens.Colors.ink).lineLimit(1)
                .accessibilityIdentifier("personName")
            HStack(spacing: 4) {
                Text("@\(profile.username)").environment(\.layoutDirection, .leftToRight)
                if profile.canSeeActivity {
                    Text("·")
                    Text("\(PersianDigits.string(profile.friendsCount)) دوست").accessibilityIdentifier("personFriends")
                }
            }
            .font(.ui(13)).foregroundStyle(Tokens.Colors.muted)
            chips(profile)
            buttons(profile).padding(.top, 6)
        }
        .padding(EdgeInsets(top: 18, leading: 16, bottom: 18, trailing: 16))
        .frame(maxWidth: .infinity)
        .meCard(radius: 28, shadow: 0.08)
    }

    /// The league, their favourite poets (from what they liked), or «صفحه‌ی خصوصی».
    private func chips(_ profile: PublicProfile) -> some View {
        WrapLayout(spacing: 6, lineSpacing: 6, centered: true) {
            if !profile.canSeeActivity {
                chip("صفحه‌ی خصوصی", fill: Tokens.Colors.ink, text: Tokens.Colors.white, id: "personPrivateChip")
            }
            if let league = profile.league {
                chip(LeaderboardLayout.leagueName(tier: league.tier), fill: Tokens.Colors.amber, text: Tokens.Colors.ink, id: "personLeague")
            }
            if profile.canSeeActivity, let poets = favouritePoets {
                chip(poets, fill: Tokens.Colors.lapisTint, text: Tokens.Colors.lapis, id: "personPoets")
            }
        }
    }

    private var favouritePoets: String? {
        let names = model.favouritePoetSlugs.compactMap { library.poet(slug: $0)?.name }
        return names.isEmpty ? nil : names.joined(separator: " و ")
    }

    private func chip(_ text: String, fill: Color, text color: Color, id: String) -> some View {
        Text(text).font(.ui(12, weight: .bold)).foregroundStyle(color)
            .padding(.horizontal, 10).padding(.vertical, 3)
            .background(Capsule().fill(fill))
            .accessibilityIdentifier(id)
    }

    private func buttons(_ profile: PublicProfile) -> some View {
        let showsFollow = profile.canFollow && profile.friendship != .friends
        return HStack(spacing: 10) {
            if profile.friendship == .friends {
                Text(FriendCopy.friends).font(.ui(15, weight: .bold)).foregroundStyle(Tokens.Colors.muted)
                    .frame(maxWidth: .infinity, minHeight: 48)
                    .background(Capsule().fill(Tokens.Colors.trackLight))
                    .accessibilityIdentifier("personFriendChip")
            }
            if showsFollow {
                Button { Task { await model.setFollowing(!profile.following) } } label: {
                    Text(FollowCopy.title(following: profile.following)).frame(maxWidth: .infinity)
                }
                .buttonStyle(.sticker(profile.following || profile.friendship == .incoming ? .secondary : .primary))
                .disabled(model.isFollowBusy)
                .accessibilityIdentifier("personFollow")
            }
            ForEach(profile.friendship.buttons, id: \.self) { action in
                Button {
                    if action.asksFirst { pendingFriendAction = PendingFriendAction(action: action, username: model.username) } else { Task { await model.perform(action) } }
                } label: { Text(FriendCopy.title(action)).frame(maxWidth: .infinity) }
                    .buttonStyle(.sticker(action.isMain && !(showsFollow && action == .send) ? .primary : .secondary))
                    .disabled(model.isBusy)
                    .accessibilityIdentifier("person-\(action)")
            }
            if model.canMessage {
                Button { Task { model.toast = await messages.openChat(username: model.username) } } label: { Text("پیام بده").frame(maxWidth: .infinity) }
                    .buttonStyle(.sticker(.secondary))
                    .accessibilityIdentifier("personMessage")
            }
        }
    }

    /// A page that is private to me: «این صفحه خصوصیه», and the way in is the friend request above.
    private func lock(_ profile: PublicProfile) -> some View {
        EmptyState(
            title: "این صفحه خصوصیه",
            message: "\(profile.short.name) صفحه‌ش رو فقط به دوستاش نشون می‌ده. درخواست دوستی بفرست؛ اگه قبول کنه، بیت‌ها و معماهاش رو می‌بینی."
        ) {
            ArtDisc(size: 76, fill: Tokens.Colors.ink, border: 5, shadow: ArtShadow.lifted) { ArtGlyph(path: ArtIcon.lock, size: 32, width: 2.2) }
        }
        .accessibilityIdentifier("personLock")
    }
}

/// «گزارش»: a reason, an optional note, and send.
struct ReportSheet: View {
    let name: String
    @Binding var isPresented: Bool
    /// Returns whether the report went through (the sheet closes then).
    let send: (PersonModel.Reason, String) async -> Bool
    @State private var reason = PersonModel.Reason.spam
    @State private var note = ""
    @State private var busy = false

    var body: some View {
        VStack(spacing: 14) {
            Text("گزارش \(name)").font(.title(24)).foregroundStyle(Tokens.Colors.ink)
            HStack(spacing: 8) {
                ForEach(PersonModel.Reason.allCases, id: \.self) { item in
                    let on = item == reason
                    Button { reason = item } label: {
                        Text(item.title).font(.ui(13, weight: on ? .bold : .medium))
                            .foregroundStyle(on ? Tokens.Colors.white : Tokens.Colors.ink)
                            .padding(.horizontal, 12).padding(.vertical, 8)
                            .background(Capsule().fill(on ? Tokens.Colors.lapis : Tokens.Colors.paper))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(on ? .isSelected : [])
                    .accessibilityIdentifier("reason-\(item)")
                }
            }
            TextField("", text: $note, prompt: Text("اگه خواستی بیشتر بگو (اختیاری)").foregroundStyle(Color(hex: 0x8A8698)), axis: .vertical)
                .font(.ui(14)).lineLimit(1...3)
                .padding(12)
                .background(RoundedRectangle(cornerRadius: 14).fill(Tokens.Colors.paper))
                .feedbackPrivate()
                .accessibilityIdentifier("reportNote")
            Button {
                busy = true
                Task {
                    if await send(reason, note) { isPresented = false }
                    busy = false
                }
            } label: { Text("بفرست").frame(maxWidth: .infinity) }
                .buttonStyle(.sticker(.primary))
                .disabled(busy)
                .accessibilityIdentifier("reportSend")
        }
        .padding(EdgeInsets(top: 28, leading: 22, bottom: 16, trailing: 22))
        .frame(maxWidth: .infinity)
        .dismissesKeyboardOnTap()
        .fitsSheetHeight()
        .stickerSheet()
        .environment(\.layoutDirection, .rightToLeft)
    }
}
