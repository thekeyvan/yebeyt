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
    /// A later batch failed: the people found stay, and this line with «دوباره» goes under them.
    private(set) var failure: String?
    private let session: Session
    private let store: any ContactsStore
    @ObservationIgnored private weak var center: MessagesCenter?
    @ObservationIgnored private var running = false
    @ObservationIgnored private var readContacts = false
    @ObservationIgnored private var contacts: [DeviceContact] = []
    @ObservationIgnored private var batches: [[String]] = []
    @ObservationIgnored private var sentBatches: Set<Int> = []
    @ObservationIgnored private var checked: Set<String> = []
    @ObservationIgnored private var found: [ContactPerson] = []

    init(session: Session, store: any ContactsStore, center: MessagesCenter? = nil) {
        self.session = session
        self.store = store
        self.center = center
    }

    /// The people who can be followed with one tap.
    var followable: [ContactPerson] { people.filter(\.canBeFollowed) }

    /// The screen opens (again, when it comes back from a person's page): the contacts are read and sent at most once.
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

    /// Reads the contacts and sends them, unless that is under way or done: the hashes of one screen go out once, so coming
    /// back to it doesn't use up the five calls an hour.
    func load() async {
        guard !running, !readContacts else { return }
        running = true
        defer { running = false }
        phase = .loading
        failure = nil
        do {
            contacts = try await store.contacts()
        } catch {
            phase = .failed(APIError.badResponse.persianMessage)
            return
        }
        readContacts = true
        batches = ContactHash.chunks(contacts.flatMap(\.emails).filter(ContactHash.isSendable).map(ContactHash.hash))
        await send()
    }

    /// The contacts are read and sent again (the person gave more of them).
    func reload() async {
        guard !running else { return }
        readContacts = false
        sentBatches = []
        checked = []
        found = []
        await load()
    }

    /// «دوباره»: only the batches that did not get through are sent again (the limit still applies).
    func retry() async {
        guard !running else { return }
        guard readContacts else { return await load() }
        running = true
        defer { running = false }
        failure = nil
        await send()
    }

    /// Sends the batches not sent yet, in order, until one fails. A failure after the first batch keeps the people found so far.
    private func send() async {
        let api = session.api
        for (index, batch) in batches.enumerated() where !sentBatches.contains(index) {
            do {
                found += try await session.authorized { try await api.contactMatches(hashes: batch, token: $0) }
                sentBatches.insert(index)
                checked.formUnion(batch)
            } catch {
                let error = error as? APIError ?? .badResponse
                failedOffline = error.isOffline
                failure = error.code == .rateLimited ? Self.tooOften : FeedbackLog.shared.shown(error)
                break
            }
        }
        var seen = Set<String>()
        people = found.filter { seen.insert($0.username).inserted }
        invitees = Self.invitees(contacts, matched: Set(people.flatMap(\.hashes)), checked: checked)
        if let failure, sentBatches.isEmpty, !batches.isEmpty {
            phase = .failed(failure)
            self.failure = nil
        } else {
            phase = people.isEmpty ? .none : .found
        }
    }

    /// The contacts all of whose addresses were sent and none of which matched, one row each, with their first sendable address.
    /// (A contact past the 5000 addresses of one search, or in a batch that failed, is not known to be absent, so it is not listed.)
    static func invitees(_ contacts: [DeviceContact], matched: Set<String>, checked: Set<String>) -> [Invitee] {
        var seen = Set<String>()
        return contacts.compactMap { contact in
            let emails = contact.emails.filter(ContactHash.isSendable)
            guard let first = emails.first, emails.allSatisfy({ checked.contains(ContactHash.hash($0)) }), !emails.contains(where: { matched.contains(ContactHash.hash($0)) }) else { return nil }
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
