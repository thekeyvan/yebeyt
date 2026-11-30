import Foundation
import Observation

/// «از مخاطبات»: asks for the contacts, reads their emails, sends only the hashes (`ContactHash`) and keeps what comes back
/// for the screen. Nothing of the contacts is kept after the screen goes: the names and addresses of the people who have
/// not come yet stay in this model, in memory.
@MainActor @Observable
final class ContactsModel {
    enum Phase: Equatable {
        /// The access is being read, or the contacts are being sent.
        case loading
        /// Our explanation, before the system's question.
        case ask
        case denied
        case found
        case none
        case failed(String)
    }

    /// A contact with no match: «هنوز نیومدن».
    struct Invitee: Identifiable, Equatable {
        var name: String
        var email: String

        var id: String { email }
    }

    /// The line for the hourly limit.
    static let tooOften = "چند بار پشت هم گشتی؛ یه ساعت دیگه دوباره امتحان کن."

    private(set) var phase = Phase.loading
    /// Only the contacts the person chose are used (iOS 18).
    private(set) var limited = false
    private(set) var people: [ContactPerson] = []
    private(set) var invitees: [Invitee] = []
    private(set) var pending: Set<String> = []
    private(set) var failedOffline = false
    private let session: Session
    private let store: any ContactsStore
    @ObservationIgnored private weak var center: MessagesCenter?

    init(session: Session, store: any ContactsStore, center: MessagesCenter? = nil) {
        self.session = session
        self.store = store
        self.center = center
    }

    /// The people who can be followed with one tap.
    var followable: [ContactPerson] { people.filter(\.canBeFollowed) }

    /// The screen opens: a screen that was asked for already goes straight to the contacts.
    func open() async {
        await apply(store.access)
    }

    /// «اجازه بده»: the system asks, then the answer decides.
    func allow() async {
        await apply(await store.requestAccess())
    }

    /// The app came back to the front: the person may have opened the access in the settings.
    func recheck() async {
        guard phase == .denied || phase == .ask else { return }
        await apply(store.access)
    }

    private func apply(_ access: ContactsAccess) async {
        limited = access == .limited
        switch access {
        case .notAsked: phase = .ask
        case .denied: phase = .denied
        case .granted, .limited: await load()
        }
    }

    /// Reads the contacts again and asks the server for the people in them.
    func load() async {
        phase = .loading
        failedOffline = false
        let contacts: [DeviceContact]
        do {
            contacts = try await store.contacts()
        } catch {
            phase = .failed(APIError.badResponse.persianMessage)
            return
        }
        let hashes = contacts.flatMap(\.emails).filter(ContactHash.isSendable).map(ContactHash.hash)
        var found: [ContactPerson] = []
        let api = session.api
        for chunk in ContactHash.chunks(hashes) {
            do {
                found += try await session.authorized { try await api.contactMatches(hashes: chunk, token: $0) }
            } catch {
                let error = error as? APIError ?? .badResponse
                failedOffline = error.isOffline
                phase = .failed(error.code == .rateLimited ? Self.tooOften : FeedbackLog.shared.shown(error))
                return
            }
        }
        var seen = Set<String>()
        people = found.filter { seen.insert($0.username).inserted }
        let matched = Set(people.flatMap(\.hashes))
        invitees = Self.invitees(contacts, matched: matched)
        phase = people.isEmpty ? .none : .found
    }

    /// The contacts none of whose addresses matched, one row each, with their first sendable address.
    static func invitees(_ contacts: [DeviceContact], matched: Set<String>) -> [Invitee] {
        var seen = Set<String>()
        return contacts.compactMap { contact in
            let emails = contact.emails.filter(ContactHash.isSendable)
            guard let first = emails.first, !emails.contains(where: { matched.contains(ContactHash.hash($0)) }) else { return nil }
            let email = ContactHash.normalize(first)
            guard seen.insert(email).inserted else { return nil }
            return Invitee(name: contact.name.isEmpty ? email : contact.name, email: email)
        }
    }

    /// Follows or stops following; shown at once and put back when the server refuses. Returns the line to show when it failed.
    func setFollowing(_ on: Bool, username: String) async -> String? {
        guard !pending.contains(username), let index = people.firstIndex(where: { $0.username == username }), people[index].following != on else { return nil }
        pending.insert(username)
        people[index].following = on
        defer { pending.remove(username) }
        let api = session.api
        do {
            try await session.authorized { try await api.setFollowing(on, username: username, token: $0) }
            return nil
        } catch {
            let error = error as? APIError ?? .badResponse
            if let now = people.firstIndex(where: { $0.username == username }) { people[now].following = !on }
            return FollowCopy.toast(for: error)
        }
    }

    /// «همه رو دنبال کن»: the public pages not followed yet, one after the other. Returns the first line that failed.
    func followAll() async -> String? {
        var failure: String?
        for person in followable {
            let line = await setFollowing(true, username: person.username)
            failure = failure ?? line
        }
        return failure
    }

    /// Does `action` to the friendship with `username`, as the search does. Returns the line to show when it failed.
    func perform(_ action: FriendAction, on username: String) async -> String? {
        guard !pending.contains(username), let index = people.firstIndex(where: { $0.username == username }), people[index].friendship == action.requires else { return nil }
        pending.insert(username)
        people[index].friendship = action.result
        defer { pending.remove(username) }
        let api = session.api
        do {
            let state = try await session.authorized { try await api.friendAction(action, username: username, token: $0) }
            if let now = people.firstIndex(where: { $0.username == username }) { people[now].friendship = state }
            center?.friendshipChanged(username, action: action, state: state)
            return nil
        } catch {
            if let now = people.firstIndex(where: { $0.username == username }) { people[now].friendship = action.requires }
            return FriendCopy.toast(for: error as? APIError ?? .badResponse)
        }
    }
}
