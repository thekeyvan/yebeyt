import SwiftUI

/// OnbVisibility: «کی صفحه‌ت رو ببینه؟». عمومی is chosen already («پیشنهاد ما»), «بعدی» sends the choice, and there is no
/// «رد شو»: everyone sees that there is a choice.
struct OnbVisibilityView: View {
    @Environment(OnboardingModel.self) private var onboarding
    @Environment(AccountModel.self) private var account
    @Environment(PrivacyStore.self) private var privacy
    @State private var choice = ProfileVisibility.public
    @State private var saving = false
    @State private var error: String?

    var body: some View {
        OnbScreen {
            OnbTopBar(current: 3)
        } content: { density in
            VStack(spacing: density.gap) {
                OnbHeading(
                    title: "کی صفحه‌ت رو ببینه؟",
                    text: "صفحه‌ت یعنی اسم و چهره‌ت، بیت‌هایی که پسندیدی یا بازنشر کردی، و معمای امروزت. دیوانت جداست و پیش‌فرضش فقط دوستاتن."
                )
                .frame(maxWidth: .infinity, alignment: .leading)
                option(.public, title: "عمومی", icon: ArtIcon.globe, fill: Tokens.Colors.lapis, tag: "پیشنهاد ما", lines: [
                    (true, "هر کسی صفحه‌ت رو می‌بینه و می‌تونه دنبالت کنه"),
                    (true, "بیت‌هات توی «تازه‌ها»ی بقیه هم میاد"),
                    (false, "پیام و بازی همچنان فقط با دوستات"),
                ])
                option(.private, title: "خصوصی", icon: ArtIcon.lock, fill: Tokens.Colors.ink, tag: nil, lines: [
                    (true, "فقط دوستات صفحه‌ت رو می‌بینن"),
                    (false, "هر کی بخواد، اول درخواست دوستی می‌ده"),
                ])
                Text("هر وقت خواستی توی «حریم خصوصی» عوضش کن.")
                    .font(.ui(12)).foregroundStyle(Color(hex: 0x8A8698)).frame(maxWidth: .infinity)
            }
        } footer: {
            VStack(spacing: 6) {
                if let error { Text(error).font(.ui(12, weight: .medium)).foregroundStyle(Tokens.Colors.fire).accessibilityIdentifier("visibilityError") }
                Button("بعدی") { save() }
                    .buttonStyle(OnbButtonStyle())
                    .disabled(saving)
                    .accessibilityIdentifier("onbNext")
            }
        }
    }

    private func save() {
        saving = true
        error = nil
        Task {
            error = await account.setVisibility(choice)
            saving = false
            if error == nil {
                if choice == .public { privacy.showPublicActivity() }  // «بیت‌هات توی «تازه‌ها»ی بقیه هم میاد»
                if let id = account.session.user?.id { VisibilityCardSeen.mark(userID: id) }  // they chose: no card later
                onboarding.next()
            }
        }
    }

    /// One of the two cards: its disc and name, the radio, and what it means (✓ for what it gives, – for what stays).
    private func option(_ value: ProfileVisibility, title: String, icon: String, fill: Color, tag: String?, lines: [(Bool, String)]) -> some View {
        let on = choice == value
        return Button { choice = value } label: {
            VStack(alignment: .leading, spacing: 10) {
                HStack(spacing: 12) {
                    ArtDisc(size: 44, fill: fill, border: 3) { ArtGlyph(path: icon, size: 20, width: 2.2) }
                    Text(title).font(.title(24)).foregroundStyle(Tokens.Colors.ink).padding(.top, 3)
                    Spacer(minLength: 0)
                    if let tag {
                        Text(tag).font(.ui(11, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                            .padding(.horizontal, 10).padding(.vertical, 3)
                            .background(Capsule().fill(Tokens.Colors.amber))
                    }
                    radio(on: on)
                }
                ForEach(lines.indices, id: \.self) { index in
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text(lines[index].0 ? "✓" : "–").font(.ui(13, weight: .bold)).foregroundStyle(lines[index].0 ? Tokens.Colors.green : Tokens.Colors.muted)
                        Text(lines[index].1).font(.ui(13)).foregroundStyle(lines[index].0 ? Tokens.Colors.ink : Tokens.Colors.muted)
                    }
                }
            }
            .padding(EdgeInsets(top: 14, leading: 16, bottom: 14, trailing: 16))
            .frame(maxWidth: .infinity, alignment: .leading)
            .background {
                RoundedRectangle(cornerRadius: 26).fill(Tokens.Colors.white)
                    .shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 11, x: 0, y: 6)
            }
            .overlay { if on { RoundedRectangle(cornerRadius: 26).strokeBorder(Tokens.Colors.lapis, lineWidth: 4) } }
            .contentShape(RoundedRectangle(cornerRadius: 26))
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(on ? .isSelected : [])
        .accessibilityIdentifier("onbVisibility-\(value.rawValue)")
    }

    private func radio(on: Bool) -> some View {
        Circle().strokeBorder(on ? Tokens.Colors.lapis : Tokens.Colors.ring, lineWidth: 3)
            .background(Circle().fill(on ? Tokens.Colors.lapis : .clear))
            .overlay { if on { ArtGlyph(path: ArtIcon.check, size: 14, width: 3.2) } }
            .frame(width: 26, height: 26)
    }
}
