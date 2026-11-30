import Contacts
import Foundation

/// Where the phone stands with the contacts: not asked yet, all of them, only the ones the person chose (iOS 18), or closed.
enum ContactsAccess: Equatable, Sendable {
    case notAsked, granted, limited, denied
}

/// A contact with at least one email: the given name (empty when it has none) and its addresses as saved.
struct DeviceContact: Equatable, Sendable {
    var name: String
    var emails: [String]
}

/// The phone's contacts, behind a protocol so tests and the debug launch can stand a fake in.
protocol ContactsStore: Sendable {
    var access: ContactsAccess { get }
    /// Shows the system's question when it has not been asked, and answers where that left the access.
    func requestAccess() async -> ContactsAccess
    /// Only the given name and the email addresses are read.
    func contacts() async throws -> [DeviceContact]
}

struct SystemContactsStore: ContactsStore {
    var access: ContactsAccess { Self.access(for: CNContactStore.authorizationStatus(for: .contacts)) }

    static func access(for status: CNAuthorizationStatus) -> ContactsAccess {
        if #available(iOS 18, *), status == .limited { return .limited }
        switch status {
        case .notDetermined: return .notAsked
        case .authorized: return .granted
        default: return .denied  // denied, restricted
        }
    }

    func requestAccess() async -> ContactsAccess {
        _ = try? await CNContactStore().requestAccess(for: .contacts)
        return access
    }

    func contacts() async throws -> [DeviceContact] {
        try await Task.detached {
            let request = CNContactFetchRequest(keysToFetch: [CNContactGivenNameKey as CNKeyDescriptor, CNContactEmailAddressesKey as CNKeyDescriptor])
            var found: [DeviceContact] = []
            try CNContactStore().enumerateContacts(with: request) { contact, _ in
                let emails = contact.emailAddresses.map { String($0.value) }
                if !emails.isEmpty { found.append(DeviceContact(name: contact.givenName, emails: emails)) }
            }
            return found
        }.value
    }
}

enum ContactsStores {
    /// The phone's contacts, or in a debug launch the fake of `-beytContacts`.
    static func make() -> any ContactsStore {
        #if DEBUG
        if let scenario = LaunchOptions.fromProcess.contacts { return FakeContactsStore(scenario) }
        #endif
        return SystemContactsStore()
    }
}
