import SwiftUI
import UIKit

/// «از مخاطبات» (boards `ContactsAsk`, `ContactsFound`, `ContactsNone`): our explanation before the system's question, the
/// people of the contacts who are here, and the ones who are not yet. `opens` is false in onboarding, which has no stack:
/// the rows don't open a page there.
struct ContactsScreen: View {
    var opens = true
    /// «پیدا کردن دوست» is the screen below, so «با نام کاربری بگرد» goes back to it instead of pushing another.
    var fromPeople = false
    @Environment(Session.self) private var session
    @Environment(MessagesCenter.self) private var center

    var body: some View {
        ContactsScreenBody(session: session, center: center, store: ContactsStores.make(), opens: opens, fromPeople: fromPeople)
    }
}

private struct ContactsScreenBody: View {
    let opens: Bool
    let fromPeople: Bool
    @State private var model: ContactsModel
    @State private var toast: String?
    @State private var pendingAction: PendingFriendAction?
    @State private var sharing = false
    @State private var picking = false
    @State private var searching = false
    /// Each count starts the work its button or event stands for, in `.task(id:)`.
    @State private var asks = 0
    @State private var retries = 0
    @State private var picks = 0
    @State private var returns = 0
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @Environment(Session.self) private var session

    init(session: Session, center: MessagesCenter, store: any ContactsStore, opens: Bool, fromPeople: Bool) {
        self.opens = opens
        self.fromPeople = fromPeople
        _model = State(initialValue: ContactsModel(session: session, store: store, center: center))
    }

    private var asking: Bool { model.phase == .ask || model.phase == .denied }

    private var inviteText: String {
        InviteMessage.text(body: InviteTone.friendly.body, link: session.user?.username.map(InviteLink.display(username:)) ?? "yebeyt.com")
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                content
            }
            .padding(.horizontal, 18)
            .padding(.top, 6)
            .padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .stickyHeader { header }
        .dottedPaper()
        .toolbar(.hidden, for: .navigationBar)
        .toast($toast)
        .askingBeforeFriendAction($pendingAction) { toast = await model.perform($0.action, on: $0.username) }
        .sheet(isPresented: $sharing) { ShareSheet(text: inviteText).presentationDetents([.medium, .large]) }
        .navigationDestination(isPresented: $searching) { PeopleScreen() }
        .contactAccessPicking(isPresented: $picking) { picks += 1 }
        .task { await model.open() }
        .task(id: asks) { if asks > 0 { await model.allow() } }
        .task(id: retries) { if retries > 0 { await model.retry() } }
        .task(id: picks) { if picks > 0 { await model.reload() } }
        .task(id: returns) { if returns > 0 { await model.recheck() } }
        .onChange(of: scenePhase) { _, phase in if phase == .active { returns += 1 } }
    }

    @ViewBuilder private var header: some View {
        if asking {
            HStack {
                RoundButton(label: "بستن", action: { dismiss() }) {
                    LineIcon(shape: SVGShape(d: "M6 6l12 12M18 6L6 18"), size: 18, lineWidth: 2.6, fill: nil).foregroundStyle(Tokens.Colors.ink)
                }
                .accessibilityIdentifier("contactsClose")
                Spacer(minLength: 0)
            }
        } else {
            ScreenHeader(title: "از مخاطبات")
        }
    }

    @ViewBuilder private var content: some View {
        switch model.phase {
        case .loading:
            ProgressView().frame(maxWidth: .infinity).padding(.top, 48)
        case .ask:
            ContactsAsk { asks += 1 } later: { dismiss() }
        case .denied:
            ContactsDenied { dismiss() }
        case .failed(let message):
            LoadFailed(offline: model.failedOffline, message: message, offlineMessage: OfflineState.line("مخاطبات")) { retries += 1 }
        case .found:
            limitedNote
            foundCard
            failedBatch
            if !model.invitees.isEmpty { invitees }
        case .none:
            limitedNote
            ContactsNone(invite: { sharing = true }, search: opens ? { if fromPeople { dismiss() } else { searching = true } } : nil)
            failedBatch
        }
    }

    // MARK: Found

    private var foundCard: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("\(PersianDigits.string(model.people.count)) نفر از مخاطبات اینجان").font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityIdentifier("contactsFound")
                Spacer(minLength: 0)
                if model.followable.count > 1 {
                    Button { Task { toast = await model.followAll() } } label: {
                        Text("همه رو دنبال کن").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.lapis).frame(minHeight: 44)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("contactsFollowAll")
                }
            }
            .padding(.horizontal, 16).padding(.top, 6)
            ForEach(model.people) { person in
                ContactRow(person: person, busy: model.pending.contains(person.username), opens: opens) { follow in
                    Task { toast = await model.setFollowing(follow, username: person.username) }
                } friend: { action in
                    if action.asksFirst { pendingAction = PendingFriendAction(action: action, username: person.username) } else { Task { toast = await model.perform(action, on: person.username) } }
                }
            }
        }
        .padding(.bottom, 6)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background { RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 11, x: 0, y: 6) }
        .feedbackPrivate()
    }

    /// A later batch failed: its line and «دوباره» under what was found.
    @ViewBuilder private var failedBatch: some View {
        if let failure = model.failure {
            LoadFailed(offline: model.failedOffline, message: failure, offlineMessage: OfflineState.line("مخاطبات")) { retries += 1 }
                .padding(.top, -24)
        }
    }

    private var invitees: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("هنوز نیومدن").font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                .padding(.horizontal, 16).padding(.top, 14).padding(.bottom, 4)
                .accessibilityAddTraits(.isHeader)
            LazyVStack(spacing: 0) {
                ForEach(model.invitees) { invitee in
                    InviteeRow(invitee: invitee) { sharing = true }
                }
            }
            Text("«دعوت» لینکت رو با پیام یا هر جا که خودت بخوای می‌فرسته. ما به کسی ایمیل نمی‌زنیم.")
                .font(.ui(12)).foregroundStyle(Tokens.Colors.muted).lineSpacing(3)
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 14)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background { RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 11, x: 0, y: 6) }
        .feedbackPrivate()  // names and emails of my contacts
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("contactsInvitees")
    }

    // MARK: Limited access

    /// iOS 18 only: the contacts the person chose, and the way to choose more. Before iOS 18 an access is all or nothing.
    @ViewBuilder private var limitedNote: some View {
        if model.limited {
            HStack(spacing: 12) {
                Text("فقط مخاطب‌هایی که اجازه دادی").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                Spacer(minLength: 0)
                Button { picking = true } label: {
                    Text("انتخاب بیشتر").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.white)
                        .padding(.horizontal, 14).frame(height: 38)
                        .background(Capsule().fill(Tokens.Colors.lapis))
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("contactsPickMore")
            }
            .padding(.horizontal, 16).padding(.vertical, 10)
            .background { RoundedRectangle(cornerRadius: 20).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 8, x: 0, y: 4) }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("contactsLimited")
        }
    }
}
