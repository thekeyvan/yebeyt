import ContactsUI
import SwiftUI
import UIKit

/// Board `ContactsAsk`: what we do with the contacts, before the system asks.
struct ContactsAsk: View {
    let allow: () -> Void
    let later: () -> Void

    var body: some View {
        VStack(spacing: 14) {
            EmptyPictures.contacts()
            Text("ببین کدوم دوستات اینجان").font(.title(26)).foregroundStyle(Tokens.Colors.ink).multilineTextAlignment(.center)
                .accessibilityAddTraits(.isHeader)
            VStack(alignment: .leading, spacing: 14) {
                point(ArtIcon.envelope, "فقط ایمیل‌ها و اسم کوچیک مخاطبات رو نگاه می‌کنیم؛ ایمیل‌ها رمزی‌شده فرستاده می‌شن و اسم‌ها از گوشیت بیرون نمی‌رن.")
                point(ArtIcon.lock, "ایمیل‌ها قبل از فرستادن روی همین گوشی رمزی می‌شن و ما نگهشون نمی‌داریم.")
                point(Self.eye, "فقط کسایی رو نشونت می‌دیم که خودشون گذاشتن با ایمیل پیدا بشن.")
            }
            .padding(18)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background { RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 11, x: 0, y: 6) }
            Button("اجازه بده", action: allow).buttonStyle(.sticker(.primary)).padding(.top, 6)
                .accessibilityIdentifier("contactsAllow")
            Button("فعلاً نه", action: later).font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.lapis)
                .accessibilityIdentifier("contactsLater")
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("contactsAsk")
    }

    private static let eye = "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0"

    private func point(_ icon: String, _ text: String) -> some View {
        HStack(spacing: 12) {
            Circle().fill(Tokens.Colors.lapis.opacity(0.12)).frame(width: 34, height: 34)
                .overlay { ArtGlyph(path: icon, size: 16, color: Tokens.Colors.lapis, width: 2.2) }
            Text(text).font(.ui(13)).foregroundStyle(Tokens.Colors.ink).lineSpacing(3).frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// The access is closed in the system's settings: the card says so and opens the settings.
struct ContactsDenied: View {
    let later: () -> Void
    @Environment(\.openURL) private var openURL

    var body: some View {
        EmptyState(
            title: "دسترسی به مخاطبات بسته‌ست",
            message: "از تنظیمات گوشی اجازه‌ی مخاطبات رو باز کن تا ببینیم کدوم دوستات اینجان. فقط ایمیل‌ها رمزی می‌شن و نگه داشته نمی‌شن.",
            action: EmptyAction("تنظیمات") { if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) } },
            link: EmptyAction("فعلاً نه", run: later)
        ) {
            EmptyPictures.contacts()
        }
        .accessibilityIdentifier("contactsDenied")
    }
}

/// Board `ContactsNone`: nobody of the contacts is here yet, so the way on is the invite link, or a search by username.
struct ContactsNone: View {
    let invite: () -> Void
    /// Nil in onboarding, which has no stack to push the search on.
    let search: (() -> Void)?

    var body: some View {
        EmptyState(
            title: "هنوز هیچ‌کدوم از مخاطبات اینجا نیستن",
            message: "شاید هنوز نیومدن، یا با یه ایمیل دیگه وارد شدن. لینک دعوتت رو بفرست؛ هر کی بیاد، دوستت می‌شه.",
            action: EmptyAction("لینک دعوت رو بفرست", icon: ArtIcon.link, run: invite),
            link: search.map { EmptyAction("با نام کاربری بگرد", run: $0) }
        ) {
            EmptyPictures.contacts()
        }
        .accessibilityIdentifier("contactsNone")
    }
}

/// A found person: face, name, @username (with «صفحه‌ی خصوصی» for a private page) and the button of where we stand.
struct ContactRow: View {
    let person: ContactPerson
    var busy = false
    var opens = true
    let follow: (Bool) -> Void
    let friend: (FriendAction) -> Void

    var body: some View {
        HStack(spacing: 12) {
            if opens {
                NavigationLink(value: Destination.person(person.username)) { identity }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("contact-\(person.username)")
            } else {
                identity
            }
            control
        }
        .padding(.horizontal, 16).padding(.vertical, 8)
    }

    private var identity: some View {
        HStack(spacing: 12) {
            FaceCircle(parts: person.avatar, size: 48)
            VStack(alignment: .leading, spacing: 0) {
                Text(person.name).font(.ui(15, weight: .bold)).foregroundStyle(Tokens.Colors.ink).lineLimit(1)
                Text(person.visibility == .private ? "@\(person.username) · صفحه‌ی خصوصی" : "@\(person.username)")
                    .font(.ui(12)).foregroundStyle(Tokens.Colors.muted).lineLimit(1)
            }
            Spacer(minLength: 0)
        }
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    /// «دنبال کن» for a public page nobody has asked or befriended yet; otherwise the friendship's own buttons (a private page: «دوستی بخواه»).
    @ViewBuilder private var control: some View {
        if person.friendship == .none, person.visibility == .public {
            FriendButton(title: FollowCopy.title(following: person.following), quiet: person.following, busy: busy) { follow(!person.following) }
                .accessibilityIdentifier("contactFollow-\(person.username)")
        } else {
            FriendControl(username: person.username, friendship: person.friendship, busy: busy, act: friend)
        }
    }
}

/// A contact with no match: initial, name, address (on the phone only) and «دعوت».
struct InviteeRow: View {
    let invitee: ContactsModel.Invitee
    let invite: () -> Void

    var body: some View {
        HStack(spacing: 12) {
            Circle().fill(Tokens.Colors.trackLight).frame(width: 44, height: 44)
                .overlay { Text(String(invitee.name.first ?? " ")).font(.title(18, scaled: false)).foregroundStyle(Tokens.Colors.muted).padding(.top, 3) }
            VStack(alignment: .leading, spacing: 0) {
                Text(invitee.name).font(.ui(15, weight: .bold)).foregroundStyle(Tokens.Colors.ink).lineLimit(1)
                if invitee.name != invitee.email {
                    Text(invitee.email).font(.ui(12)).foregroundStyle(Tokens.Colors.muted).lineLimit(1)
                        .environment(\.layoutDirection, .leftToRight)
                }
            }
            Spacer(minLength: 0)
            Button(action: invite) {
                Text("دعوت").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.lapis)
                    .padding(.horizontal, 14).frame(height: 38)
                    .overlay { Capsule().strokeBorder(Tokens.Colors.lapis, lineWidth: 2) }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("invite-\(invitee.email)")
        }
        .padding(.horizontal, 16).padding(.vertical, 8)
    }
}

extension View {
    /// iOS 18: the system's picker to give the app more contacts, when access is limited. Before iOS 18 there is no
    /// limited access, so there is nothing to pick.
    @ViewBuilder func contactAccessPicking(isPresented: Binding<Bool>, done: @escaping () -> Void) -> some View {
        if #available(iOS 18, *) {
            contactAccessPicker(isPresented: isPresented) { _ in done() }
        } else {
            self
        }
    }
}
