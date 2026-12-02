import Foundation
import Testing
@testable import Yebeyt

// MARK: Normalising and hashing

struct ContactHashTests {
    /// `printf '%s' 'a@b.com' | shasum -a 256`
    @Test func knownVectors() {
        #expect(ContactHash.hash("a@b.com") == "fb98d44ad7501a959f3f4f4a3f004fe2d9e581ea6207e218c4b02c08a4d75adf")
        #expect(ContactHash.hash("sara@example.com") == "259b65833bbadfd58ee66dde290489a6e51518339de4886d2331027751f0913a")
    }

    @Test func anAddressIsTrimmedAndLowerCasedButNothingElse() {
        #expect(ContactHash.normalize("  Sara.Ghazal+yb@Example.COM \n") == "sara.ghazal+yb@example.com")
        #expect(ContactHash.hash(" Sara.Ghazal+yb@Example.COM ") == "bbea550b78249ea2786886b2aa7f2ddd1f7c49329b5633ef856e7fc05a469f73")
        #expect(ContactHash.hash("sara.ghazal+yb@example.com") != ContactHash.hash("saraghazal@example.com"))
    }

    @Test func aHashIs64LowerCaseHexDigits() {
        let hash = ContactHash.hash("A@B.com")
        #expect(hash.count == 64 && hash.allSatisfy { "0123456789abcdef".contains($0) })
    }

    @Test func relayAndEmptyAddressesAreNotSent() {
        #expect(!ContactHash.isSendable("x7k2q@privaterelay.appleid.com"))
        #expect(!ContactHash.isSendable(" X7K2Q@PrivateRelay.AppleID.com "))
        #expect(!ContactHash.isSendable("   "))
        #expect(ContactHash.isSendable("sara@example.com"))
    }
}

// MARK: Chunks

struct ContactChunksTests {
    private func hashes(_ count: Int) -> [String] { (0..<count).map { String(format: "%064x", $0) } }

    @Test func aCallTakesAtMostAThousand() {
        let chunks = ContactHash.chunks(hashes(2500))
        #expect(chunks.map(\.count) == [1000, 1000, 500])
        #expect(ContactHash.chunks(hashes(1000)).map(\.count) == [1000])
        #expect(ContactHash.chunks([]).isEmpty)
    }

    @Test func aPhoneWithMoreThanFiveThousandSendsTheFirstFiveCalls() {
        let all = hashes(7200)
        let chunks = ContactHash.chunks(all)
        #expect(chunks.count == 5 && chunks.allSatisfy { $0.count == 1000 })
        #expect(chunks.flatMap { $0 } == Array(all.prefix(5000)))
    }

    @Test func aRepeatedAddressIsSentOnce() {
        let one = hashes(3)
        #expect(ContactHash.chunks(one + one).flatMap { $0 } == one)
    }
}

// MARK: The model

/// A contacts store with a fixed answer.
private final class StaticContacts: ContactsStore, @unchecked Sendable {
    private let lock = NSLock()
    private var current: ContactsAccess
    private let afterAsking: ContactsAccess
    private let list: [DeviceContact]
    private(set) var asked = 0

    init(_ access: ContactsAccess, afterAsking: ContactsAccess = .granted, contacts: [DeviceContact] = []) {
        current = access
        self.afterAsking = afterAsking
        list = contacts
    }

    var access: ContactsAccess { lock.withLock { current } }

    func requestAccess() async -> ContactsAccess {
        lock.withLock {
            asked += 1
            if current == .notAsked { current = afterAsking }
            return current
        }
    }

    func set(_ access: ContactsAccess) { lock.withLock { current = access } }

    func contacts() async throws -> [DeviceContact] { list }
}

private func person(_ username: String, hash: String, visibility: String = "public", friendship: String = "none", following: Bool = false) -> String {
    #"{"username":"\#(username)","displayName":"\#(username)","avatar":null,"canPlay":true,"friendship":"\#(friendship)","isFriend":\#(friendship == "friends"),"visibility":"\#(visibility)","following":\#(following),"hashes":["\#(hash)"]}"#
}

private let negar = DeviceContact(name: "نگار", emails: ["Negar@Example.com"])
private let omid = DeviceContact(name: "امید", emails: ["omid@icloud.com"])
private let relay = DeviceContact(name: "ملیکا", emails: ["x@privaterelay.appleid.com"])

@MainActor
struct ContactsModelTests {
    @Test func theQuestionIsOurOwnBeforeTheSystemsAndNothingIsSentUntilItIsAnswered() async {
        let env = SignedInStub()
        defer { env.cleanUp() }
        let store = StaticContacts(.notAsked)
        let model = ContactsModel(session: env.session, store: store)
        await model.open()
        #expect(model.phase == .ask && store.asked == 0)
        #expect(env.stub.requests(to: "/v1/people/contacts").isEmpty)
    }

    @Test func foundContactsComeBackAsPeopleAndTheOthersAreInvitees() async {
        let env = SignedInStub { request in
            request.path == "/v1/people/contacts"
                ? .json(200, #"{"items":[\#(person("negar", hash: ContactHash.hash("negar@example.com")))]}"#) : .json(404, "{}")
        }
        defer { env.cleanUp() }
        let model = ContactsModel(session: env.session, store: StaticContacts(.notAsked, contacts: [negar, omid, relay]))
        await model.open()
        await model.allow()
        #expect(model.phase == .found && !model.limited)
        #expect(model.people.map(\.username) == ["negar"])
        #expect(model.invitees == [ContactsModel.Invitee(name: "امید", email: "omid@icloud.com")], "a matched contact and a relay address are not invited")
    }

    @Test func onlyHashesLeaveThePhoneAndNeverARelayAddress() async throws {
        let env = SignedInStub { _ in .json(200, #"{"items":[]}"#) }
        defer { env.cleanUp() }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: [negar, omid, relay]))
        await model.open()
        let calls = env.stub.requests(to: "/v1/people/contacts")
        #expect(calls.count == 1)
        let body = String(decoding: calls[0].body, as: UTF8.self)
        #expect(!body.contains("@") && !body.contains("example") && !body.contains("icloud") && !body.contains("نگار"))
        let sent = try #require(calls[0].json["hashes"] as? [String])
        #expect(Set(sent) == [ContactHash.hash("negar@example.com"), ContactHash.hash("omid@icloud.com")])
    }

    @Test func nobodyFoundIsTheNoneState() async {
        let env = SignedInStub { _ in .json(200, #"{"items":[]}"#) }
        defer { env.cleanUp() }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: [omid]))
        await model.open()
        #expect(model.phase == .none && model.people.isEmpty)
    }

    @Test func aClosedAccessIsTheDeniedStateAndNothingIsSent() async {
        let env = SignedInStub()
        defer { env.cleanUp() }
        let store = StaticContacts(.denied)
        let model = ContactsModel(session: env.session, store: store)
        await model.open()
        #expect(model.phase == .denied && env.stub.requests(to: "/v1/people/contacts").isEmpty)
        store.set(.granted)  // opened in the settings
        await model.recheck()
        #expect(model.phase == .none, "back from the settings the contacts are read")
    }

    @Test func aLimitedAccessUsesWhatWasGivenAndSaysSo() async {
        let env = SignedInStub { _ in .json(200, #"{"items":[]}"#) }
        defer { env.cleanUp() }
        let model = ContactsModel(session: env.session, store: StaticContacts(.notAsked, afterAsking: .limited, contacts: [omid]))
        await model.open()
        await model.allow()
        #expect(model.limited && model.phase == .none)
        #expect(model.invitees.map(\.email) == ["omid@icloud.com"])
    }

    @Test func theHourlyLimitShowsACalmLine() async {
        let env = SignedInStub { _ in .json(429, #"{"error":"rate_limited"}"#) }
        defer { env.cleanUp() }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: [omid]))
        await model.open()
        #expect(model.phase == .failed(ContactsModel.tooOften))
    }

    @Test func aLongListGoesInChunksOfAThousandAndAtMostFive() async {
        let env = SignedInStub { _ in .json(200, #"{"items":[]}"#) }
        defer { env.cleanUp() }
        let many = (0..<5400).map { DeviceContact(name: "", emails: ["person\($0)@example.com"]) }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: many))
        await model.open()
        let sizes = env.stub.requests(to: "/v1/people/contacts").map { ($0.json["hashes"] as? [String])?.count }
        #expect(sizes == [1000, 1000, 1000, 1000, 1000])
    }

    @Test func comingBackToTheScreenSendsNothingAgain() async {
        let env = SignedInStub { _ in .json(200, #"{"items":[]}"#) }
        defer { env.cleanUp() }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: [omid]))
        await model.open()
        await model.open()  // back from a person's page
        await model.recheck()  // the app came to the front
        #expect(env.stub.requests(to: "/v1/people/contacts").count == 1)
    }

    @Test func aRecheckDuringTheLoadSendsNothingTwice() async {
        let env = SignedInStub { _ in .json(200, #"{"items":[]}"#) }
        env.stub.delay = 0.3
        defer { env.cleanUp() }
        let store = StaticContacts(.notAsked, contacts: [omid])
        let model = ContactsModel(session: env.session, store: store)
        await model.open()
        async let allowed: Void = model.allow()
        try? await Task.sleep(for: .milliseconds(100))
        await model.recheck()  // the system's question closed and the app came back, while the load runs
        await allowed
        #expect(env.stub.requests(to: "/v1/people/contacts").count == 1)
    }

    @Test func contactsPastTheCheckedAddressesAreNotListedAsNotYetHere() async {
        let env = SignedInStub { _ in .json(200, #"{"items":[]}"#) }
        defer { env.cleanUp() }
        let many = (0..<5002).map { DeviceContact(name: "p\($0)", emails: ["person\($0)@example.com"]) }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: many))
        await model.open()
        #expect(model.invitees.count == 5000)
        #expect(!model.invitees.contains { $0.email == "person5001@example.com" })
    }

    @Test func aLaterBatchFailingKeepsThePeopleAndRetryingSendsOnlyTheFailedOnes() async {
        let hash = ContactHash.hash("person0@example.com")
        let calls = LockedCounter()
        let env = SignedInStub { request in
            guard request.path == "/v1/people/contacts" else { return .json(404, "{}") }
            let n = calls.next()
            if n == 1 { return .json(200, #"{"items":[\#(person("negar", hash: hash))]}"#) }
            return n == 2 ? .json(429, #"{"error":"rate_limited"}"#) : .json(200, #"{"items":[]}"#)
        }
        defer { env.cleanUp() }
        let many = (0..<2500).map { DeviceContact(name: "p\($0)", emails: ["person\($0)@example.com"]) }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: many))
        await model.open()
        #expect(model.phase == .found && model.people.map(\.username) == ["negar"])
        #expect(model.failure == ContactsModel.tooOften)
        #expect(model.invitees.count == 999, "only the first batch was checked, and one of it matched")
        await model.retry()
        #expect(model.failure == nil && model.people.map(\.username) == ["negar"])
        let sizes = env.stub.requests(to: "/v1/people/contacts").map { ($0.json["hashes"] as? [String])?.count }
        #expect(sizes == [1000, 1000, 1000, 500], "the first batch is not sent again")
        #expect(model.invitees.count == 2499)
    }

    @Test func aContactWithTwoAddressesIsMatchedByEitherAndNotInvited() {
        let both = DeviceContact(name: "علی", emails: ["ali@a.com", "ali@b.com"])
        let matched: Set = [ContactHash.hash("ali@b.com")]
        let all = Set(["ali@a.com", "ali@b.com", "omid@icloud.com", "x@y.com"].map(ContactHash.hash))
        #expect(ContactsModel.invitees([both, omid], matched: matched, checked: all).map(\.email) == ["omid@icloud.com"])
        #expect(ContactsModel.invitees([DeviceContact(name: "", emails: ["x@y.com"])], matched: [], checked: all).map(\.name) == ["x@y.com"])
    }

    @Test func askingAllSendsARequestToEveryoneNotAskedYet() async {
        let hash = ContactHash.hash("negar@example.com")
        let env = SignedInStub { request in
            switch request.path {
            case "/v1/people/contacts": .json(200, #"{"items":[\#(person("negar", hash: hash)),\#(person("pedram", hash: hash, visibility: "private"))]}"#)
            default: .json(200, #"{"friendship":"requested"}"#)
            }
        }
        defer { env.cleanUp() }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: [negar]))
        await model.open()
        #expect(model.requestable.map(\.username) == ["negar", "pedram"])
        #expect(await model.requestAll() == nil)
        #expect(model.people.map(\.friendship) == [.requested, .requested] && model.requestable.isEmpty)
        #expect(env.stub.requests(to: "/v1/follows/negar").isEmpty, "a contact is asked, not followed")
    }

    @Test func askingAllStopsAtTheHourlyLimit() async {
        let hash = ContactHash.hash("negar@example.com")
        let env = SignedInStub { request in
            switch request.path {
            case "/v1/people/contacts": .json(200, #"{"items":[\#(person("negar", hash: hash)),\#(person("arman", hash: hash)),\#(person("pedram", hash: hash))]}"#)
            case "/v1/friend-requests/negar": .json(200, #"{"friendship":"requested"}"#)
            default: .json(429, #"{"error":"rate_limited"}"#)
            }
        }
        defer { env.cleanUp() }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: [negar]))
        await model.open()
        #expect(await model.requestAll() == ContactsModel.requestLimit)
        #expect(model.people.map(\.friendship) == [.requested, .none, .none], "the one before the limit went through, the one that met it is back")
        #expect(env.stub.requests(to: "/v1/friend-requests/pedram").isEmpty, "nothing is sent after the limit")
    }

    @Test func aFriendRequestToAPrivatePageMovesTheRow() async {
        let hash = ContactHash.hash("negar@example.com")
        let env = SignedInStub { request in
            request.path == "/v1/people/contacts"
                ? .json(200, #"{"items":[\#(person("pedram", hash: hash, visibility: "private"))]}"#) : .json(200, #"{"friendship":"requested"}"#)
        }
        defer { env.cleanUp() }
        let model = ContactsModel(session: env.session, store: StaticContacts(.granted, contacts: [negar]))
        await model.open()
        #expect(await model.perform(.send, on: "pedram") == nil)
        #expect(model.people.first?.friendship == .requested)
    }
}

// MARK: The fake of the debug launch

struct FakeContactsTests {
    @Test func theScenariosHaveTheirAccess() async throws {
        #expect(FakeContactsStore(.found).access == .notAsked)
        #expect(FakeContactsStore(.denied).access == .denied)
        let limited = FakeContactsStore(.limited)
        #expect(await limited.requestAccess() == .limited)
        #expect(try await limited.contacts().count == 2)
        #expect(await FakeContactsStore(.denied).requestAccess() == .denied)
        #expect(LaunchOptions(["beytContacts": "limited"]).contacts == .limited)
        #expect(LaunchOptions(["beytContacts": "nope"]).contacts == nil)
    }

    @Test func theInfoPlistExplainsTheContactsInPersian() throws {
        let text = try #require(Bundle.main.object(forInfoDictionaryKey: "NSContactsUsageDescription") as? String)
        #expect(text == "برای اینکه ببینی کدوم دوستات توی یه بیت هستن. فقط ایمیل‌ها، رمزی‌شده، و نگه داشته نمی‌شن.")
    }
}

private final class LockedCounter: @unchecked Sendable {
    private let lock = NSLock()
    private var count = 0
    func next() -> Int { lock.withLock { count += 1; return count } }
}
