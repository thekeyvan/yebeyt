import SwiftUI

/// حریم خصوصی: who sees what and who may reach me. Kept on the phone and, with an account, on the server.
struct PrivacyScreen: View {
    @Environment(PrivacyStore.self) private var privacy
    @Environment(AccountModel.self) private var account
    @State private var visibilityError: String?
    @State private var usageOn = StatsCenter.shared.isEnabled

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if let visibility = account.session.user?.visibility { pageCard(visibility) }
                section(nil) {
                    audience("بیت‌هایی که پسندیدم و بازنشر کردم", "توی صفحه‌م و «تازه‌ها»ی بقیه", \.reactionsAudience, id: "reactions")
                    divider
                    audience("معمای امروزم", "حل کردم یا نه، با چند فرصت", \.dailyAudience, id: "daily")
                    divider
                    audience("دیوانم", "بیت‌هایی که نگه داشتم", \.keptAudience, id: "kept")
                    divider
                    toggle("با ایمیلم پیدام کنن", \.findableByEmail, note: "کسی که ایمیلت توی مخاطباتشه، تو رو توی یه بیت می‌بینه. ایمیلت به هیچ‌کس نشون داده نمی‌شه.", id: "email")
                }
                section("دوستات چی ببینن") {
                    toggle("آنلاین بودنم", \.showOnline, id: "online")
                    divider
                    toggle("اسمم توی رده‌بندیِ همه", \.inGlobalLeaderboard, note: "توی لیگ خودت همیشه دیده می‌شی", id: "leaderboard")
                }
                section("کی می‌تونه…") {
                    choice("بهم پیام بده", \.messagesFrom, [(.all, "همه"), (.friends, "دوستا")], id: "messages")
                    divider
                    choice("دعوتم کنه به بازی", \.gameInvitesFrom, [(.all, "همه"), (.friends, "دوستا")], id: "invites")
                }
                section("بازنشر") {
                    toggle("دوستام بتونن بیت‌هایی که می‌فرستم رو بازنشر کنن", \.allowReposts, id: "reposts")
                }
                section(nil) { usageToggle }
                note
            }
            .padding(.horizontal, 18)
            .padding(.top, 6)
            .padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .stickyHeader { header }
        .dottedPaper()
        .toolbar(.hidden, for: .navigationBar)
        .task { await privacy.refresh() }
    }

    private var header: some View {
        HStack(spacing: 12) {
            BackButton()
            VStack(alignment: .leading, spacing: 0) {
                Text("حریم خصوصی").font(.title(30)).foregroundStyle(Tokens.Colors.ink).accessibilityAddTraits(.isHeader)
                Text("خودت انتخاب کن کی چی ببینه.").font(.ui(13)).foregroundStyle(Tokens.Colors.muted)
            }
            Spacer(minLength: 0)
        }
    }

    private var divider: some View { Tokens.Colors.chipBorder.frame(height: 1) }

    private func section(_ title: String?, @ViewBuilder rows: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            if let title {
                Text(title).font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.lapis).padding(.top, 4).padding(.bottom, 2)
                    .accessibilityAddTraits(.isHeader)
            }
            rows()
        }
        .padding(EdgeInsets(top: 10, leading: 16, bottom: 4, trailing: 16))
        .frame(maxWidth: .infinity, alignment: .leading)
        .meCard()
    }

    /// «صفحه‌ی من»: عمومی or خصوصی, and what each means. The three rows under it keep their own settings.
    private func pageCard(_ visibility: ProfileVisibility) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("صفحه‌ی من").font(.title(22)).foregroundStyle(Tokens.Colors.ink).accessibilityAddTraits(.isHeader)
            SegmentedControl(
                options: [(ProfileVisibility.public, "عمومی"), (.private, "خصوصی")],
                selection: Binding(get: { visibility }, set: { new in Task { visibilityError = await account.setVisibility(new) } }),
                style: .divan, label: "صفحه‌ی من", idPrefix: "privacy-visibility"
            )
            Text("عمومی: هر کسی صفحه‌ت رو می‌بینه و دنبالت می‌کنه. خصوصی: فقط دوستات؛ بقیه درخواست می‌دن. کسی که خصوصی بشی و دنبالت می‌کرد ولی دوستت نیست، دیگه نمی‌بینه.")
                .font(.ui(12.5)).foregroundStyle(Tokens.Colors.muted).lineSpacing(4)
                .accessibilityIdentifier("privacy-visibility-note")
            if let visibilityError { Text(visibilityError).font(.ui(12, weight: .medium)).foregroundStyle(Tokens.Colors.fire) }
        }
        .padding(EdgeInsets(top: 14, leading: 16, bottom: 14, trailing: 16))
        .frame(maxWidth: .infinity, alignment: .leading)
        .meCard()
    }

    /// A row of three: همه · دوستام · فقط خودم, with its title and a line under it, the control across the card.
    private func audience(_ title: String, _ note: String, _ keyPath: WritableKeyPath<PrivacySettings, PrivacySettings.ShownTo>, id: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                Text(note).font(.ui(12)).foregroundStyle(Tokens.Colors.muted)
            }
            SegmentedControl(
                options: [(PrivacySettings.ShownTo.everyone, "همه"), (.friends, "دوستام"), (.me, "فقط خودم")],
                selection: Binding(get: { privacy.settings[keyPath: keyPath] }, set: { privacy.set(keyPath, to: $0) }),
                style: .divan, label: title, idPrefix: "privacy-\(id)"
            )
        }
        .padding(.vertical, 12)
    }

    private func choice<Value: Hashable>(
        _ title: String, _ keyPath: WritableKeyPath<PrivacySettings, Value>, _ options: [(Value, String)], id: String
    ) -> some View {
        HStack(spacing: 10) {
            Text(title).font(.ui(14, weight: .medium)).foregroundStyle(Tokens.Colors.ink)
            Spacer(minLength: 0)
            SegmentedControl(
                options: options, selection: Binding(get: { privacy.settings[keyPath: keyPath] }, set: { privacy.set(keyPath, to: $0) }),
                style: .pill, label: title, idPrefix: "privacy-\(id)"
            )
            .fixedSize()
        }
        .padding(.vertical, 12)
    }

    private func toggle(_ title: String, _ keyPath: WritableKeyPath<PrivacySettings, Bool>, note: String? = nil, id: String) -> some View {
        Toggle(isOn: Binding(get: { privacy.settings[keyPath: keyPath] }, set: { privacy.set(keyPath, to: $0) })) {
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(.ui(14, weight: .medium)).foregroundStyle(Tokens.Colors.ink).multilineTextAlignment(.leading)
                if let note { Text(note).font(.ui(12)).foregroundStyle(Tokens.Colors.muted) }
            }
        }
        .toggleStyle(MeSwitchStyle())
        .padding(.vertical, 12)
        .accessibilityIdentifier("privacy-\(id)")
    }

    /// «آمار استفاده»: on this phone only, for guests too; it never goes to the server's privacy settings.
    private var usageToggle: some View {
        Toggle(isOn: Binding(get: { usageOn }, set: { usageOn = $0; StatsCenter.shared.isEnabled = $0 })) {
            VStack(alignment: .leading, spacing: 0) {
                Text("آمار استفاده").font(.ui(14, weight: .medium)).foregroundStyle(Tokens.Colors.ink).multilineTextAlignment(.leading)
                Text("فقط اینکه کدوم صفحه‌ها و بازی‌ها استفاده می‌شن، بدون اسم، متن یا هر چیزی که تو رو بشناسونه.")
                    .font(.ui(12)).foregroundStyle(Tokens.Colors.muted)
            }
        }
        .toggleStyle(MeSwitchStyle())
        .padding(.vertical, 12)
        .accessibilityIdentifier("privacy-usage")
    }

    private var note: some View {
        HStack(spacing: 12) {
            LineIcon(shape: LockIcon(), size: 18, lineWidth: 2.4, fill: nil).foregroundStyle(Tokens.Colors.ink)
                .frame(width: 40, height: 40)
                .background(Circle().fill(Tokens.Colors.amber))
                .overlay(Circle().strokeBorder(Tokens.Colors.white, lineWidth: 3))
                .stickerShadow(ShadowToken(y: 2, blur: 6, opacity: 0.22))
                .tilted(-8)
            Text("بیت‌هایی که نگه می‌داری رو فقط دوستات می‌بینن، اگه بخوای.")
                .font(.ui(13)).foregroundStyle(Tokens.Colors.ink).lineSpacing(5)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, 16).padding(.vertical, 14)
        .meCard()
        .accessibilityElement(children: .combine)
    }
}
