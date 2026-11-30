import SwiftUI

/// The tabs under a page that can be seen: پسندیده‌ها · معماها · نشان‌ها (board `PersonPublic`).
struct PersonTabs: View {
    let model: PersonModel
    let profile: PublicProfile
    @State private var tab = PersonModel.Tab.reactions

    var body: some View {
        VStack(spacing: 12) {
            SegmentedControl(
                options: [(PersonModel.Tab.reactions, "پسندیده‌ها"), (.daily, "معماها"), (.badges, "نشان‌ها")],
                selection: $tab, style: .divan, label: "صفحه‌ی \(profile.short.name)", idPrefix: "personTab"
            )
            switch tab {
            case .reactions: PersonActivityList(model: model, kind: .reactions)
            case .daily: PersonActivityList(model: model, kind: .daily)
            case .badges: PersonBadges(ids: profile.badges)
            }
        }
        .task(id: profile.canSeeActivity) {
            await model.loadActivity(.reactions)
            await model.loadActivity(.daily)
        }
    }
}

/// One kind of what they show: the lines newest first, a page at a time; or why there is none.
private struct PersonActivityList: View {
    let model: PersonModel
    let kind: ActivityKind

    var body: some View {
        let activity = model.activity(kind)
        LazyVStack(spacing: 10) {
            switch activity.phase {
            case .idle:
                ProgressView().padding(.top, 24)
            case .hidden:
                note("\(model.name) این رو نشون نمی‌ده.")
                    .accessibilityIdentifier("activityHidden")
            case .failed:
                EmptyCard(title: "نرسید", message: "این بخش الان نیومد.", action: EmptyAction("دوباره") { Task { await model.loadActivity(kind) } })
            case .loaded where activity.items.isEmpty:
                note(kind == .reactions ? "هنوز بیتی نپسندیده یا بازنشر نکرده." : "هنوز معمایی حل نکرده.")
                    .accessibilityIdentifier("activityEmpty")
            case .loaded:
                ForEach(activity.items) { item in
                    ActivityRow(item: item)
                        .onAppear { if item.id == activity.items.last?.id { Task { await model.loadMore(kind) } } }
                }
            }
        }
    }

    private func note(_ text: String) -> some View {
        Text(text).font(.ui(13)).foregroundStyle(Tokens.Colors.muted).multilineTextAlignment(.center)
            .frame(maxWidth: .infinity).padding(.vertical, 28)
    }
}

/// A line of someone's page: a couplet they liked or reposted (tap to read it) with what they did and when, or a daily puzzle.
private struct ActivityRow: View {
    @Environment(AppModel.self) private var app
    @Environment(Library.self) private var library
    @Environment(PoetryStore.self) private var poetry
    let item: ActivityItem
    @State private var shown: ShownCouplet?

    private var route: ReaderRoute? { item.key.flatMap(FeedText.coupletRoute(of:)) }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let route {
                if let shown { couplet(shown, route) } else { CoupletPlaceholder(source: ShownCouplet.placeholderSource(route, library: library)) }
            }
            HStack {
                Text(FeedText.activityLine(item)).font(.ui(12)).foregroundStyle(Tokens.Colors.muted)
                Spacer(minLength: 0)
                if let shown { Text(shown.poet).font(.ui(12)).foregroundStyle(Tokens.Colors.muted) }
            }
        }
        .padding(EdgeInsets(top: 14, leading: 16, bottom: 12, trailing: 16))
        .frame(maxWidth: .infinity, alignment: .leading)
        .meCard(radius: 22, shadow: 0.08)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("activityItem")
        .task(id: item.key) {
            guard let route else { return }
            shown = await ShownCouplet.load(route, poetry: poetry, library: library)
        }
    }

    private func couplet(_ shown: ShownCouplet, _ route: ReaderRoute) -> some View {
        Button { app.openReader(route) } label: {
            VStack(alignment: .leading, spacing: 4) {
                Text(shown.couplet.m1).font(.poemRegular(16))
                if !shown.couplet.m2.isEmpty { Text(shown.couplet.m2).font(.poem(16)) }
            }
            .foregroundStyle(Tokens.Colors.ink)
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("activityCouplet")
    }
}

/// «نشان‌ها»: the badges they earned that the server can tell, with the app's own badge art and names.
private struct PersonBadges: View {
    let ids: [String]

    var body: some View {
        let badges = MeBadge.earned(ids: ids)
        if badges.isEmpty {
            Text("هنوز نشانی نگرفته.").font(.ui(13)).foregroundStyle(Tokens.Colors.muted)
                .frame(maxWidth: .infinity).padding(.vertical, 28)
                .accessibilityIdentifier("badgesEmpty")
        } else {
            HStack(spacing: 6) {
                ForEach(badges) { BadgeTile(badge: $0) }
            }
            .padding(EdgeInsets(top: 14, leading: 12, bottom: 12, trailing: 12))
            .meCard(shadow: 0.08)
            .accessibilityIdentifier("personBadges")
        }
    }
}
