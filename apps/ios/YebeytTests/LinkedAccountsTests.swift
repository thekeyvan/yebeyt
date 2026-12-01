import Foundation
import Testing
@testable import Yebeyt

private struct FakeCredentials: CredentialSource {
    var result: Result<ProviderSignIn, SignInError>
    func signIn(with provider: AuthProvider) async throws -> ProviderSignIn { try result.get() }

    static let google = FakeCredentials(result: .success(ProviderSignIn(credential: .google(idToken: "google-id-token"), name: nil)))
    static let apple = FakeCredentials(result: .success(ProviderSignIn(credential: .apple(identityToken: "apple-id-token", authorizationCode: "code-1", nonce: "raw"), name: nil)))
    static let canceled = FakeCredentials(result: .failure(.canceled))
}

private let appleRelay = #"{"provider":"apple","email":"q7x2@privaterelay.appleid.com","relay":true,"createdAt":"2026-11-23T08:00:00.000Z"}"#
private let googleMail = #"{"provider":"google","email":"niloofar@gmail.com","relay":false,"createdAt":"2026-11-24T08:00:00.000Z"}"#

@MainActor
struct LinkedAccountsTests {
    @MainActor private struct Fixture {
        var linked = LinkedAccounts()
        var account: AccountModel
        var session: Session
        var stub: StubServer
        var stats: GameStats
        var keychain: KeychainStore
    }

    /// `items` is what `GET /v1/me/identities` answers; `link` answers `POST /v1/me/identities`; `unlink` the DELETE.
    private func fixture(
        credentials: FakeCredentials = .google, items: [String] = [appleRelay],
        link: StubServer.Response = .json(200, #"{"linked":true,"switched":false,"user":\#(StubJSON.user(username: "niloofar"))}"#),
        unlink: StubServer.Response = .json(204, "")
    ) -> Fixture {
        let keychain = KeychainStore(service: "com.yebeyt.tests.\(UUID().uuidString)")
        keychain.write("r0")
        let list = Locked(items)
        let stub = StubServer { request in
            switch (request.method, request.path) {
            case ("GET", "/v1/me/identities"): .json(200, #"{"items":[\#(list.value.joined(separator: ","))]}"#)
            case ("POST", "/v1/me/identities"):
                { if case .json(200, _) = link, request.json["provider"] as? String == "google" { list.value.append(googleMail) }; return link }()
            case ("DELETE", "/v1/me/identities/apple"):
                { if case .json(204, _) = unlink { list.value.removeAll { $0.contains("apple") } }; return unlink }()
            case ("POST", "/v1/auth/refresh"): .json(200, StubJSON.session(access: "a1", refresh: "r1", username: "niloofar"))
            default: .json(404, "{}")
            }
        }
        let session = Session(api: stub.api, store: keychain)
        let stats = GameStats(defaults: GameFixtures.defaults())
        let account = AccountModel(session: session, stats: stats, credentials: credentials)
        return Fixture(account: account, session: session, stub: stub, stats: stats, keychain: keychain)
    }

    @Test func rowsShowTheAddressAndHideApplesRelay() async {
        let f = fixture(items: [appleRelay, googleMail])
        defer { f.keychain.delete() }
        await f.linked.load(session: f.session)
        #expect(f.linked.rows == [
            .init(provider: .apple, isLinked: true, email: "مخفی (اپل)"),
            .init(provider: .google, isLinked: true, email: "niloofar@gmail.com"),
        ])
        #expect(f.linked.canUnlink)
    }

    @Test func oneSignInCannotBeTakenAwayAndTheOtherRowIsEmpty() async {
        let f = fixture(items: [googleMail])
        defer { f.keychain.delete() }
        await f.linked.load(session: f.session)
        #expect(f.linked.rows[0] == .init(provider: .apple, isLinked: false, email: nil))
        #expect(f.linked.rows[1].isLinked)
        #expect(!f.linked.canUnlink)
        let line = await f.linked.unlink(.google, session: f.session)
        #expect(line == APIError.server(status: 409, code: .lastIdentity, allowedAt: nil).persianMessage)
        #expect(f.stub.requests.filter { $0.method == "DELETE" }.isEmpty)
    }

    @Test func aSignInWithoutAnAddressSaysSo() {
        let item = APIIdentity(provider: .google, email: nil, relay: false, createdAt: "2026-11-24T08:00:00.000Z")
        #expect(LinkedAccounts.emailLine(item) == LinkedAccounts.noEmail)
    }

    @Test func linkingSendsTheProvidersCredentialAndReloadsTheRows() async {
        let f = fixture()
        defer { f.keychain.delete() }
        await f.linked.load(session: f.session)
        #expect(f.linked.rows[1].isLinked == false)
        let line = await f.linked.link(.google, account: f.account)
        #expect(line == nil)
        let post = f.stub.requests(to: "/v1/me/identities").first { $0.method == "POST" }
        #expect(post?.json["provider"] as? String == "google")
        #expect(post?.json["idToken"] as? String == "google-id-token")
        #expect(post?.authorization?.hasPrefix("Bearer ") == true)
        #expect(f.linked.rows[1].isLinked)
        #expect(f.linked.conflict == nil)
    }

    @Test func linkingAppleSendsTheTokenTheCodeAndTheRawNonce() async {
        let f = fixture(credentials: .apple, items: [googleMail])
        defer { f.keychain.delete() }
        _ = await f.account.link(.apple)
        let body = f.stub.requests(to: "/v1/me/identities").first { $0.method == "POST" }?.json
        #expect(body?["provider"] as? String == "apple")
        #expect(body?["identityToken"] as? String == "apple-id-token")
        #expect(body?["authorizationCode"] as? String == "code-1")
        #expect(body?["nonce"] as? String == "raw")
    }

    @Test func aClosedSheetChangesNothing() async {
        let f = fixture(credentials: .canceled)
        defer { f.keychain.delete() }
        let line = await f.linked.link(.google, account: f.account)
        #expect(line == nil)
        #expect(f.stub.requests(to: "/v1/me/identities").isEmpty)
    }

    @Test func aSignInOfAnotherAccountOpensTheConflictWithItsUsername() async {
        let f = fixture(link: .json(409, #"{"error":"identity_in_use","username":"sara.ghazal"}"#))
        defer { f.keychain.delete() }
        let line = await f.linked.link(.google, account: f.account)
        #expect(line == nil)
        #expect(f.linked.conflict == .init(provider: .google, username: "sara.ghazal"))
        let message = LinkConflictCopy.message(provider: .google, username: "sara.ghazal")
        #expect(message.contains("@sara.ghazal"))
        #expect(message.contains("گوگل"))
    }

    @Test func aConflictWithoutAUsernameSaysOnlyAnotherAccount() async {
        let f = fixture(link: .json(409, #"{"error":"identity_in_use","username":null}"#))
        defer { f.keychain.delete() }
        _ = await f.linked.link(.google, account: f.account)
        #expect(f.linked.conflict == .init(provider: .google, username: nil))
        let message = LinkConflictCopy.message(provider: .google, username: nil)
        #expect(message.contains("به یه حساب دیگه وصله"))
        #expect(!message.contains("@"))
    }

    @Test func aSwitchedAnswerSignsInAsTheOtherAccount() async {
        let other = StubJSON.user(username: "sara.ghazal")
        let f = fixture(link: .json(200, #"{"linked":true,"switched":true,"accessToken":"a-other","refreshToken":"r-other","user":\#(other)}"#))
        defer { f.keychain.delete() }
        let outcome = await f.account.link(.google)
        #expect(outcome == .switched)
        #expect(f.session.user?.username == "sara.ghazal")
        #expect(f.keychain.read() == "r-other")
    }

    private func userJSON(id: String, username: String) -> String {
        StubJSON.user(username: username).replacingOccurrences(of: "00000000-0000-0000-0000-000000000009", with: id)
    }

    private func switchedFixture() -> Fixture {
        let other = userJSON(id: "new-id", username: "sara.ghazal")
        let f = fixture(link: .json(200, #"{"linked":true,"switched":true,"accessToken":"a-other","refreshToken":"r-other","user":\#(other)}"#))
        f.session.apply(APISession(accessToken: "a0", refreshToken: "r0", user: APIUser(id: "old-id", username: nil, displayName: nil, usernameChangedAt: nil, createdAt: "2026-11-23T08:00:00.000Z", providers: [.apple])))
        return f
    }

    @Test func aSwitchHandsTheGamePointsAndTheLocalDataToTheNewAccountAndRunsTheSignInWorkAgain() async {
        let f = switchedFixture()
        defer { f.keychain.delete() }
        f.stats.claim(for: "old-id")
        var moved: [String] = []
        f.account.onSwitched = { from, to in moved = [from, to] }
        let before = f.account.signInGeneration
        #expect(await f.account.link(.google) == .switched)
        #expect(f.stats.owner == "new-id")
        #expect(moved == ["old-id", "new-id"])
        #expect(f.account.signInGeneration == before + 1)
    }

    @Test func aPlainLinkDoesNotRunTheSignInWorkAgain() async {
        let f = fixture()
        defer { f.keychain.delete() }
        let before = f.account.signInGeneration
        #expect(await f.account.link(.google) == .linked)
        #expect(f.account.signInGeneration == before)
    }

    @Test func aProviderTokenTheServerRefusesMakesOnePostAndKeepsTheSession() async {
        let f = fixture(link: .json(401, #"{"error":"invalid_token"}"#))
        defer { f.keychain.delete() }
        f.session.apply(APISession(accessToken: "a0", refreshToken: "r0", user: APIUser(id: "old-id", username: "niloofar", displayName: nil, usernameChangedAt: nil, createdAt: "2026-11-23T08:00:00.000Z", providers: [.apple])))
        let outcome = await f.account.link(.google)
        #expect(outcome == .failed(APIError.server(status: 401, code: .invalidToken, allowedAt: nil).persianMessage))
        #expect(f.stub.requests(to: "/v1/me/identities").filter { $0.method == "POST" }.count == 1)
        #expect(f.stub.requests(to: "/v1/auth/refresh").isEmpty)
        #expect(f.session.isSignedIn)
    }

    @Test func aFailedReloadKeepsTheLastList() async {
        let f = fixture(items: [appleRelay, googleMail])
        defer { f.keychain.delete() }
        await f.linked.load(session: f.session)
        f.stub.respond { _ in .offline }
        await f.linked.load(session: f.session)
        #expect(f.linked.rows.allSatisfy { $0.isLinked })
    }

    @Test func aSwitchedLinkInTheSectionReloadsTheRows() async {
        let other = StubJSON.user(username: "sara.ghazal")
        let f = fixture(link: .json(200, #"{"linked":true,"switched":true,"accessToken":"a-other","refreshToken":"r-other","user":\#(other)}"#))
        defer { f.keychain.delete() }
        _ = await f.linked.link(.google, account: f.account)
        #expect(f.linked.items != nil)
        #expect(f.stub.requests(to: "/v1/me/identities").contains { $0.method == "GET" && $0.authorization == "Bearer a-other" })
    }

    @Test func otherLinkFailuresAreShownAsTheirLine() async {
        let taken = fixture(link: .json(409, #"{"error":"provider_taken"}"#))
        defer { taken.keychain.delete() }
        #expect(await taken.linked.link(.google, account: taken.account) == APIError.server(status: 409, code: .providerTaken, allowedAt: nil).persianMessage)
        let busy = fixture(link: .json(429, #"{"error":"rate_limited"}"#))
        defer { busy.keychain.delete() }
        #expect(await busy.linked.link(.google, account: busy.account) == APIError.server(status: 429, code: .rateLimited, allowedAt: nil).persianMessage)
    }

    @Test func unlinkingAskedWithTwoRemovesOneAndReloads() async {
        let f = fixture(items: [appleRelay, googleMail])
        defer { f.keychain.delete() }
        await f.linked.load(session: f.session)
        #expect(await f.linked.unlink(.apple, session: f.session) == nil)
        #expect(f.stub.requests(to: "/v1/me/identities/apple").first?.method == "DELETE")
        #expect(f.linked.rows[0].isLinked == false)
        #expect(!f.linked.canUnlink)
    }

    @Test func aFailedAppleRevokeKeepsTheRowAndSaysTryAgain() async {
        let f = fixture(items: [appleRelay, googleMail], unlink: .json(502, #"{"error":"apple_revoke_failed"}"#))
        defer { f.keychain.delete() }
        await f.linked.load(session: f.session)
        let line = await f.linked.unlink(.apple, session: f.session)
        #expect(line == "الان نشد، یه کم دیگه دوباره امتحان کن")
        #expect(f.linked.rows[0].isLinked)
    }

    @Test func theErrorCarriesTheOtherAccountsUsername() async {
        let stub = StubServer { _ in .json(409, #"{"error":"identity_in_use","username":"sara.ghazal"}"#) }
        do {
            _ = try await stub.api.linkIdentity(.google(idToken: "x"), token: "t")
            Issue.record("expected a throw")
        } catch {
            #expect(error as? APIError == .identityInUse(username: "sara.ghazal"))
        }
    }

    @Test func theOnboardingLineNamesTheOtherProviderAndHidesWhenBothAreLinkedOrUnknown() {
        #expect(UsernameStep.otherProvider(of: .apple, linked: [.apple]) == .google)
        #expect(UsernameStep.otherProvider(of: .google, linked: [.google]) == .apple)
        #expect(UsernameStep.otherProvider(of: .apple, linked: [.apple, .google]) == nil)
        #expect(UsernameStep.otherProvider(of: nil, linked: [.apple]) == nil)
    }

    @Test func linkingFromTheUsernameStepSkipsToTheFriendsStep() {
        let onboarding = OnboardingModel(start: .username, defaults: GameFixtures.defaults())
        onboarding.linkedToExistingAccount()
        #expect(onboarding.step == .friends)
        let elsewhere = OnboardingModel(start: .taste, defaults: GameFixtures.defaults())
        elsewhere.linkedToExistingAccount()
        #expect(elsewhere.step == .taste)
    }

    @Test func theDebugArgumentsAreRead() {
        let options = AccountLaunchOptions(["beytIdentities": "both", "beytLinkConflict": "1", "beytLinkSwitches": 1])
        #expect(options.identities == [.apple, .google])
        #expect(options.linkConflict && options.linkSwitches)
        #expect(AccountLaunchOptions(["beytIdentities": "google"]).identities == [.google])
        #expect(AccountLaunchOptions([:]).identities == [.apple])
        #expect(!AccountLaunchOptions([:]).linkConflict)
        #expect(LaunchOptions(["beytRoute": "linked"]).mePath == [.linkedAccounts])
    }
}

private final class Locked<Value>: @unchecked Sendable {
    private let lock = NSLock()
    private var stored: Value
    init(_ value: Value) { stored = value }
    var value: Value {
        get { lock.withLock { stored } }
        set { lock.withLock { stored = newValue } }
    }
}
