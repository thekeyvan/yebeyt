#if DEBUG
import Foundation
import os

/// `-beytContacts found|none|denied|limited`: the phone's contacts are a fake, and the fake server answers the matching.
/// `found`: five contacts, three of them (نگار, آرمان, پدرام: the last has a private page) are on the fake server and two are not
/// (امید, مهان); a sixth has an Apple relay address, which is never sent or shown. `none`: only the two who are not there. `denied`:
/// the access is closed. `limited`: the person gave two contacts (نگار, امید) and the screen says so. The question of the system
/// is answered with yes, so «اجازه بده» goes on to the list.
enum ContactsScenario: String {
    case found, none, denied, limited
}

final class FakeContactsStore: ContactsStore, @unchecked Sendable {
    static let negar = DeviceContact(name: "نگار", emails: ["Negar@Example.com "])
    static let arman = DeviceContact(name: "آرمان", emails: ["arman@example.com"])
    static let pedram = DeviceContact(name: "پدرام", emails: ["pedram@example.com"])
    static let omid = DeviceContact(name: "امید", emails: ["omid@icloud.com"])
    static let mahan = DeviceContact(name: "مهان", emails: ["mahan.t@gmail.com"])
    static let relay = DeviceContact(name: "ملیکا", emails: ["x7k2q@privaterelay.appleid.com"])

    private let scenario: ContactsScenario
    private let state: OSAllocatedUnfairLock<ContactsAccess>

    init(_ scenario: ContactsScenario) {
        self.scenario = scenario
        state = OSAllocatedUnfairLock(initialState: scenario == .denied ? .denied : .notAsked)
    }

    var access: ContactsAccess { state.withLock { $0 } }

    func requestAccess() async -> ContactsAccess {
        state.withLock { access in
            if access == .notAsked { access = scenario == .limited ? .limited : .granted }
            return access
        }
    }

    func contacts() async throws -> [DeviceContact] {
        switch scenario {
        case .found, .denied: [Self.negar, Self.arman, Self.pedram, Self.omid, Self.mahan, Self.relay]
        case .none: [Self.omid, Self.mahan, Self.relay]
        case .limited: [Self.negar, Self.omid]
        }
    }
}

/// The fake server's side of `POST /v1/people/contacts`: the hashes of the three addresses it knows give their people,
/// as they stand with me now (a follow or a request made on the screen is kept for the run).
enum DebugContactsBackend {
    static let known = [("negar@example.com", "negar"), ("arman@example.com", "arman"), ("pedram@example.com", "pedram")]

    static func answer(method: String, path: String, body: Data, relations: DebugFriendsBackend.Relations = DebugFriendsBackend.shared) -> (Int, String)? {
        guard method == "POST", path == "/v1/people/contacts" else { return nil }
        let sent = ((try? JSONSerialization.jsonObject(with: body) as? [String: Any])?["hashes"] as? [String]) ?? []
        let items = known.compactMap { email, username -> String? in
            let hash = ContactHash.hash(email)
            guard sent.contains(hash) else { return nil }
            let state = relations.state(of: username)
            let visibility = DebugFriendsBackend.isPrivate(username) ? "private" : "public"
            return String(DebugFriendsBackend.person(username).dropLast())
                + #","canPlay":true,"friendship":"\#(state.rawValue)","isFriend":\#(state == .friends),"visibility":"\#(visibility)","following":\#(relations.isFollowing(username)),"hashes":["\#(hash)"]}"#
        }
        return (200, #"{"items":[\#(items.joined(separator: ","))]}"#)
    }
}
#endif
