import SwiftUI

/// «تازه‌ها» on the home tab (Calm): the heading with «پیدا کردن دوست», then what friends and the people followed did, newest
/// first; while there is none, a line and the people to follow. A guest sees a card that asks for an account.
struct FriendsFeedSection: View {
    @Environment(Session.self) private var session
    @Environment(AccountModel.self) private var account

    var body: some View {
        if session.isSignedIn {
            FeedSectionBody(session: session)
        } else {
            VStack(alignment: .leading, spacing: 10) {
                SectionHeading(title: "تازه‌ها").padding(.top, 4)
                EmptyCard(
                    title: "ببین بقیه چی می‌خونن", message: "با یه حساب، آدم‌ها رو دنبال کن و بیت‌هایی که می‌پسندن رو همین‌جا ببین.",
                    action: EmptyAction("ورود یا ساخت حساب") { account.require(.follow) {} }
                )
            }
            .accessibilityIdentifier("feedGuest")
        }
    }
}

private struct FeedSectionBody: View {
    @Environment(\.scenePhase) private var scenePhase
    @Environment(BlockedPeople.self) private var blocked
    @Environment(AppModel.self) private var app
    @State private var feed: FeedModel

    init(session: Session) {
        _feed = State(initialValue: FeedModel(session: session))
    }

    var body: some View {
        // Lazy, so the next page is asked for only when the last card scrolls into view.
        LazyVStack(alignment: .leading, spacing: 10) {
            SectionHeading(title: "تازه‌ها", link: "پیدا کردن دوست", destination: .people)
                .padding(.top, 4)
            let visible = blocked.visible(feed.entries)
            if feed.followsNobody(hiding: blocked) { quietFeed }
            if visible.isEmpty { emptyCard }
            ForEach(visible) { entry in
                FeedCard(item: entry.item, counts: entry.item.key.flatMap { feed.counts[$0] })
                    .onAppear { if entry.id == visible.last?.id { Task { await feed.loadMore(hiding: blocked) } } }
            }
        }
        // Someone at the end of what was loaded was blocked: no row at the end will come into view, so ask for more.
        .onChange(of: blocked.usernames) {
            if let last = feed.entries.last, blocked.visible([last]).isEmpty { Task { await feed.loadMore(hiding: blocked) } }
        }
        .task { await feed.refresh() }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { Task { await feed.refresh() } }
        }
    }

    /// Nothing from friends or follows: «هنوز کسی رو دنبال نمی‌کنی…» and the people to follow, then the suggested items.
    @ViewBuilder private var quietFeed: some View {
        Text("هنوز کسی رو دنبال نمی‌کنی؛ اینا رو بقیه گذاشتن. هر کی رو دوست داشتی، دنبالش کن.")
            .font(.ui(13)).foregroundStyle(Tokens.Colors.muted).lineSpacing(4)
            .accessibilityIdentifier("feedFollowsNobody")
        if !feed.suggestions.entries.isEmpty { carousel }
    }

    private var carousel: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 10) {
                ForEach(feed.suggestions.entries) { entry in
                    SuggestionCard(entry: entry, busy: feed.suggestions.pending.contains(entry.id)) { on in
                        Task {
                            if let line = await feed.suggestions.setFollowing(on, username: entry.id) {
                                app.showToast(line)
                            } else if on {
                                await feed.refresh()  // what they did comes in now
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 6)
        }
        .scrollIndicators(.hidden)
        .padding(.horizontal, -18)
        .accessibilityIdentifier("feedSuggestions")
    }

    /// The feed could not be read, or has nothing at all (not even people to suggest).
    @ViewBuilder private var emptyCard: some View {
        if feed.failed, !feed.loaded {
            EmptyCard(title: "نرسید", message: "تازه‌ها الان نیومد. یه بار دیگه امتحان کن.", action: EmptyAction("دوباره") { Task { await feed.refresh() } })
        } else if feed.loaded, feed.suggestions.entries.isEmpty {
            EmptyCard(title: "اینجا جای تازه‌هاست", message: "هر چی دوستات و آدم‌هایی که دنبال می‌کنی بگن و بپسندن، همین‌جا می‌آد.", action: EmptyAction("پیدا کردن دوست") { app.homePath.append(.people) })
        }
    }
}

/// One thing a friend did: their face, «کیان یه بیت به اشتراک گذاشت» over how long ago, and for a couplet the couplet
/// (tap to read it) with ♥ and repost counts, send and keep; for the day's puzzle «تو هم» when it is today's.
private struct FeedCard: View {
    @Environment(AppModel.self) private var app
    @Environment(Library.self) private var library
    @Environment(PoetryStore.self) private var poetry
    @Environment(ReaderMarks.self) private var marks
    @Environment(AccountModel.self) private var account
    let item: FeedItem
    let counts: ReactionCounts?
    @State private var shown: ShownCouplet?

    private var route: ReaderRoute? { item.key.flatMap(FeedText.coupletRoute(of:)) }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            header
            if let shown { couplet(shown) } else if let route { CoupletPlaceholder(source: placeholderSource(route)) }
            if route != nil { actions }
        }
        .padding(EdgeInsets(top: 12, leading: 14, bottom: route == nil ? 12 : 6, trailing: 14))
        .background {
            RoundedRectangle(cornerRadius: 22).fill(Tokens.Colors.white)
                .shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 6, x: 0, y: 3)
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("feedItem")
        .task(id: item.key) {
            guard let route else { return }
            shown = await ShownCouplet.load(route, poetry: poetry, library: library)
        }
    }

    private func placeholderSource(_ route: ReaderRoute) -> String { ShownCouplet.placeholderSource(route, library: library) }

    private var header: some View {
        HStack(spacing: 10) {
            FaceCircle(parts: item.user.avatar, size: 36)
            VStack(alignment: .leading, spacing: 0) {
                (Text(item.user.name).font(.ui(14, weight: .bold)) + Text(" \(FeedText.action(item))").font(.ui(14)))
                    .foregroundStyle(Tokens.Colors.ink)
                    .accessibilityLabel(FeedText.headline(item))
                Text(FeedText.relativeTime(item.at)).font(.ui(12)).foregroundStyle(Tokens.Colors.muted)
            }
            Spacer(minLength: 0)
            if item.suggested {
                Text("پیشنهاد").font(.ui(11, weight: .bold)).foregroundStyle(Tokens.Colors.muted)
                    .padding(.horizontal, 10).padding(.vertical, 3)
                    .background(Capsule().fill(Tokens.Colors.trackLight))
                    .accessibilityIdentifier("feedSuggestedTag")
            }
            if FeedText.isTodaysDaily(item) {
                Button { app.play(.daily) } label: {
                    Text("تو هم").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.lapis)
                }
                .accessibilityIdentifier("feedJoinDaily")
            }
        }
    }

    /// The couplet on the board's soft box with the poet under it; tap to read it.
    private func couplet(_ shown: ShownCouplet) -> some View {
        Button { if let route { app.openReader(route) } } label: {
            VStack(spacing: 0) {
                Text(shown.couplet.m1).font(.poem(18))
                if !shown.couplet.m2.isEmpty { Text(shown.couplet.m2).font(.poem(18)) }
                Text(shown.poet).font(.ui(12)).foregroundStyle(Tokens.Colors.muted).padding(.top, 2)
            }
            .foregroundStyle(Tokens.Colors.ink)
            .multilineTextAlignment(.center)
            .lineSpacing(6)
            .frame(maxWidth: .infinity)
            .padding(EdgeInsets(top: 10, leading: 12, bottom: 10, trailing: 12))
            .background(RoundedRectangle(cornerRadius: 16).fill(Tokens.Colors.boardPaper))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("feedCouplet")
    }

    // MARK: Actions

    /// ♥ and repost with their counts, send; keep at the other end.
    @ViewBuilder private var actions: some View {
        if let route {
            let liked = marks.contains(.liked, poemPath: route.path, couplet: route.couplet)
            let reposted = marks.contains(.reposted, poemPath: route.path, couplet: route.couplet)
            let kept = marks.contains(.kept, poemPath: route.path, couplet: route.couplet)
            HStack {
                HStack(spacing: 14) {
                    action("پسند این بیت", .like, on: liked, count: counts.map { FeedModel.shown($0.likes, serverMine: $0.likedByMe, localMine: liked) }, color: liked ? Tokens.Colors.magenta : Tokens.Colors.ink, id: "feedLike") {
                        LineIcon(shape: HeartIcon(), size: 20, lineWidth: 2.2, fill: liked ? Tokens.Colors.magenta : nil)
                    } tap: {
                        account.require(.likes, needed: !liked) { marks.toggle(.liked, poemPath: route.path, couplet: route.couplet) }
                    }
                    action("بازنشر این بیت", .repost, on: reposted, count: counts.map { FeedModel.shown($0.reposts, serverMine: $0.repostedByMe, localMine: reposted) }, color: reposted ? Tokens.Colors.lapis : Tokens.Colors.ink, id: "feedRepost") {
                        LineIcon(shape: RepostIcon(), size: 20, lineWidth: 2.2, fill: nil)
                    } tap: {
                        account.require(.likes, needed: !reposted) { marks.toggle(.reposted, poemPath: route.path, couplet: route.couplet) }
                    }
                    action("بفرست این بیت", .send, on: false, count: nil, color: Tokens.Colors.ink, id: "feedSend") {
                        LineIcon(shape: MessagesIcon(), size: 20, lineWidth: 2.2, fill: nil)
                    } tap: {
                        if let shown { app.share = ReaderModel.Share(text: ReaderText.shareText(shown.couplet, poet: shown.poet, title: shown.title)) }
                    }
                }
                Spacer(minLength: 0)
                action("نگه داشتن این بیت", .keep, on: kept, count: nil, color: Tokens.Colors.ink, id: "feedKeep") {
                    LineIcon(shape: BookmarkIcon(), size: 20, lineWidth: 2.2, fill: kept ? Tokens.Colors.ink : nil)
                } tap: {
                    marks.toggleKept(poemPath: route.path, couplet: route.couplet) { app.showToast($0, undo: $1) }
                }
            }
        }
    }

    /// An icon with its count, in `color` (magenta ♥ and lapis repost when on, as on the Calm board; ink otherwise).
    private func action(_ label: String, _ mark: Burst.Action, on: Bool, count: Int?, color: Color, id: String, @ViewBuilder icon: @escaping () -> some View, tap: @escaping () -> Void) -> some View {
        MarkButton(action: tap) { taps in
            HStack(spacing: 4) {
                icon().markMotion(mark, on: on, taps: taps)
                if let count, count > 0 { Text(PersianDigits.string(count)).font(.ui(12, weight: .bold)) }
            }
            .foregroundStyle(color)
            .padding(4)
            .contentShape(Rectangle())
        }
        .buttonStyle(.press)
        .accessibilityLabel(label)
        .accessibilityAddTraits(on ? .isSelected : [])
        .accessibilityIdentifier(id)
        .disabled(mark == .send && shown == nil)
    }
}
