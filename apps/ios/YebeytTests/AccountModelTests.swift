import CryptoKit
import Foundation
import Testing
@testable import Yebeyt

/// A provider that answers at once (or says no), for the sign-in flow.
private struct FakeCredentials: CredentialSource {
    var result: Result<ProviderSignIn, SignInError>
    func signIn(with provider: AuthProvider) async throws -> ProviderSignIn { try result.get() }

    static func google(name: String? = "Niloofar") -> FakeCredentials {
        FakeCredentials(result: .success(ProviderSignIn(credential: .google(idToken: "google-id-token"), name: name)))
    }

    static let apple = FakeCredentials(result: .success(ProviderSignIn(credential: .apple(identityToken: "apple-id-token", authorizationCode: "code-1", nonce: "raw"), name: nil)))
    static let canceled = FakeCredentials(result: .failure(.canceled))
}

struct NonceTests {
    @Test func theNonceIsRandomAndLongEnough() {
        let nonces = (0..<20).map { _ in AppleNonce.random() }
        #expect(Set(nonces).count == 20)
        #expect(nonces.allSatisfy { $0.count == 32 })
        #expect(AppleNonce.random(length: 64).count == 64)
    }

    @Test func appleGetsTheHashAndTheServerTheRawValue() {
        // SHA-256 of «abc» is a well-known value, lower-case hex like the server's.
        #expect(AppleNonce.sha256("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
        let raw = AppleNonce.random()
        #expect(AppleNonce.sha256(raw) == SHA256.hash(data: Data(raw.utf8)).map { String(format: "%02x", $0) }.joined())
        #expect(AppleNonce.sha256(raw) != raw)
        #expect(AppleNonce.sha256(raw).count == 64)
    }
}

@MainActor
struct AccountModelTests {
    private struct Fixture {
        var account: AccountModel
        var session: Session
        var stub: StubServer
        var stats: GameStats
        var keychain: KeychainStore
    }

    private func fixture(credentials: FakeCredentials, signedIn: Bool = false, username: String? = nil, stats: GameStats? = nil) -> Fixture {
        let keychain = KeychainStore(service: "com.yebeyt.tests.\(UUID().uuidString)")
        if signedIn { keychain.write("r0") }
        let stub = StubServer { request in
            switch request.path {
            case "/v1/auth/review":
                request.json["password"] as? String == "right-password-for-testers"
                    ? .json(200, StubJSON.session(access: "a-demo", refresh: "r-demo", username: "demo.apple"))
                    : .json(401, #"{"error":"invalid_token"}"#)
            case "/v1/auth/google", "/v1/auth/apple": .json(200, StubJSON.session(access: "a1", refresh: "r1", username: username))
            case "/v1/me/username": .json(200, StubJSON.user(username: request.json["username"] as? String))
            case "/v1/me/profile": .json(200, StubJSON.user(username: "niloofar", displayName: request.json["displayName"] as? String))
            case "/v1/me/progress": .json(200, #"{"points":0,"streakDays":0,"streakLastDate":null,"bestByGame":{}}"#)
            default: .json(404, "{}")
            }
        }
        let stats = stats ?? GameStats(defaults: GameFixtures.defaults())
        let session = Session(api: stub.api, store: keychain)
        return Fixture(account: AccountModel(session: session, stats: stats, credentials: credentials), session: session, stub: stub, stats: stats, keychain: keychain)
    }

    // MARK: Gate triggers

    @Test func aGuestIsStoppedByTheGateAndTheActionWaits() {
        let f = fixture(credentials: .google())
        defer { f.keychain.delete() }
        var ran = 0
        f.account.require(.likes) { ran += 1 }
        #expect(ran == 0)
        #expect(f.account.prompt == .gate(.likes))
    }

    @Test func aGuestOpeningAGameLinkMeetsTheGateAndTheGameOpensAfterTheSignIn() async {
        let f = fixture(credentials: .google(), username: "niloofar")
        defer { f.keychain.delete() }
        let model = AppModel()
        model.open(.game("M4R9"), account: f.account)
        #expect(model.game == nil)
        #expect(f.account.prompt == .gate(.games))
        #expect(await f.account.signInFromGate(with: .google) == nil)
        #expect(model.game == .gameLink("M4R9"))
    }

    @Test func aChallengeLinkNeedsNoAccountAndAnInviteLinkOpensThePersonsPage() {
        let f = fixture(credentials: .google())
        defer { f.keychain.delete() }
        let model = AppModel()
        model.open(.challenge("7KQ2"), account: f.account)
        #expect(model.game == .challenge("7KQ2"))
        #expect(f.account.prompt == nil)
        model.select(.explore)
        model.open(.person("sara"), account: f.account)
        #expect(model.game == nil)
        #expect(model.selectedTab == .home)
        #expect(model.homePath == [.person("sara")])
        #expect(f.account.prompt == nil)
    }

    // MARK: The tester sign-in (App Review and Google Play)

    @Test func theDemoSignInPostsTheNameAndPasswordAndTakesTheSamePathAsAProvider() async {
        let f = fixture(credentials: .canceled)  // no provider sheet is ever asked
        defer { f.keychain.delete() }
        var ran = 0
        f.account.require(.messages) { ran += 1 }
        #expect(f.account.prompt == .gate(.messages))
        let error = await f.account.signInFromGate(.demo(username: " demo.apple ", password: "right-password-for-testers"))
        #expect(error == nil)
        #expect(f.stub.requests(to: "/v1/auth/review").first?.json["username"] as? String == "demo.apple")
        #expect(f.account.isSignedIn)
        #expect(f.session.user?.username == "demo.apple")
        #expect(f.account.prompt == nil)
        #expect(ran == 1)  // the waiting action goes ahead, as after Apple or Google
        #expect(f.keychain.read() == "r-demo")
    }

    @Test func aWrongDemoPasswordSaysSoAndSignsNobodyIn() async {
        let f = fixture(credentials: .canceled)
        defer { f.keychain.delete() }
        f.account.require(.messages) {}
        let error = await f.account.signInFromGate(.demo(username: "demo.apple", password: "nope"))
        #expect(error != nil)
        #expect(!f.account.isSignedIn)
        #expect(f.account.prompt == .gate(.messages))  // still asking
    }

    @Test func aGuestsPointsStayOutOfItsWayAndGoToTheDemoAccount() async {
        let stats = GameStats(defaults: GameFixtures.defaults())
        stats.award(40)
        let f = fixture(credentials: .canceled, stats: stats)
        defer { f.keychain.delete() }
        #expect(await f.account.signIn(.demo(username: "demo.google", password: "right-password-for-testers")) == .signedIn(needsUsername: false))
        #expect(f.stub.requests(to: "/v1/me/progress").count == 1)
    }

    @Test func aSignedInPersonGoesStraightThrough() async {
        let f = fixture(credentials: .google(), signedIn: true)
        defer { f.keychain.delete() }
        var ran = 0
        f.account.require(.messages) { ran += 1 }
        for _ in 0..<50 where ran == 0 { try? await Task.sleep(for: .milliseconds(20)) }  // the user is looked up first
        #expect(ran == 1)  // the lookup failed (no such server): the action still goes ahead
        #expect(f.account.prompt == nil)
    }

    @Test func laterDropsTheActionAndClosesTheGate() {
        let f = fixture(credentials: .google())
        defer { f.keychain.delete() }
        var ran = 0
        f.account.require(.likes) { ran += 1 }
        f.account.dismissPrompt()
        #expect(f.account.prompt == nil)
        f.account.finishPrompt()
        #expect(ran == 0)
    }

    @Test func theGateTitlesFitTheCopy() {
        #expect("برای \(AccountFeature.likes.title) یه حساب لازمه" == "برای پسند و بازنشر یه حساب لازمه")
        #expect("برای \(AccountFeature.messages.title) یه حساب لازمه" == "برای پیام دادن به دوستات یه حساب لازمه")
    }

    @Test func afterSigningInFromTheGateTheActionGoesAheadWhenThereIsAUsername() async {
        let f = fixture(credentials: .google(), username: "niloofar")
        defer { f.keychain.delete() }
        var ran = 0
        f.account.require(.likes) { ran += 1 }
        let error = await f.account.signInFromGate(with: .google)
        #expect(error == nil)
        #expect(ran == 1)
        #expect(f.account.prompt == nil)
        #expect(f.session.isSignedIn)
        #expect(f.keychain.read() == "r1")
    }

    @Test func aNewAccountGoesThroughTheUsernameBeforeTheActionRuns() async {
        let f = fixture(credentials: .google())
        defer { f.keychain.delete() }
        var ran = 0
        f.account.require(.messages) { ran += 1 }
        _ = await f.account.signInFromGate(with: .google)
        #expect(f.account.prompt == .username)
        #expect(ran == 0)
        let error = await f.account.saveProfile(displayName: " Niloofar ", username: "niloofar")
        #expect(error == nil)
        f.account.finishPrompt()
        #expect(ran == 1)
        #expect(f.account.prompt == nil)
    }

    @Test func aCanceledSheetChangesNothingAndAFailureShowsAPersianLine() async {
        let canceled = fixture(credentials: .canceled)
        defer { canceled.keychain.delete() }
        canceled.account.require(.likes) {}
        #expect(await canceled.account.signInFromGate(with: .apple) == nil)
        #expect(canceled.account.prompt == .gate(.likes))
        #expect(!canceled.session.isSignedIn)

        let failing = fixture(credentials: .google())
        defer { failing.keychain.delete() }
        failing.stub.respond { _ in .json(401, #"{"error":"invalid_token"}"#) }
        failing.account.require(.likes) {}
        let message = await failing.account.signInFromGate(with: .google)
        #expect(message == APIError.server(status: 401, code: .invalidToken, allowedAt: nil).persianMessage)
        #expect(failing.account.prompt == .gate(.likes))
    }

    // MARK: Sign-in requests

    @Test func appleSendsTheIdentityTokenTheCodeAndTheRawNonce() async {
        let f = fixture(credentials: .apple, username: "ali")
        defer { f.keychain.delete() }
        let outcome = await f.account.signIn(with: .apple)
        #expect(outcome == .signedIn(needsUsername: false))
        let request = f.stub.requests(to: "/v1/auth/apple").first
        #expect(request?.json["identityToken"] as? String == "apple-id-token")
        #expect(request?.json["authorizationCode"] as? String == "code-1")
        #expect(request?.json["nonce"] as? String == "raw")
        #expect(f.account.provider == .apple)
    }

    @Test func theProvidersNameOnlyFillsTheNameField() async {
        let f = fixture(credentials: .google(name: "Niloofar Sh"))
        defer { f.keychain.delete() }
        _ = await f.account.signIn(with: .google)
        #expect(f.account.providerName == "Niloofar Sh")
        #expect(f.stub.requests.allSatisfy { !String(decoding: $0.body, as: UTF8.self).contains("Niloofar") })  // never sent by sign-in
        _ = await f.account.saveProfile(displayName: "Niloofar Sh", username: "niloofar")
        #expect(f.stub.requests(to: "/v1/me/profile").first?.json["displayName"] as? String == "Niloofar Sh")
        #expect(f.account.providerName == nil)
    }

    @Test func savingSendsTheUsernameAndTheTrimmedName() async {
        let f = fixture(credentials: .google(), signedIn: true)
        defer { f.keychain.delete() }
        f.stub.respond { request in
            switch request.path {
            case "/v1/auth/refresh": .json(200, StubJSON.session(access: "a1", refresh: "r1"))
            default: .json(200, StubJSON.user(username: "ali", displayName: "علی"))
            }
        }
        #expect(await f.account.saveProfile(displayName: "  علی ", username: "ali") == nil)
        #expect(f.stub.requests(to: "/v1/me/username").first?.json["username"] as? String == "ali")
        #expect(f.stub.requests(to: "/v1/me/profile").first?.json["displayName"] as? String == "علی")
        #expect(f.session.user?.displayName == "علی")
    }

    @Test func aTakenUsernameComesBackAsPersianCopy() async {
        let f = fixture(credentials: .google(), signedIn: true)
        defer { f.keychain.delete() }
        f.stub.respond { request in
            request.path == "/v1/auth/refresh" ? .json(200, StubJSON.session(access: "a1", refresh: "r1")) : .json(409, #"{"error":"username_taken"}"#)
        }
        #expect(await f.account.saveProfile(displayName: "", username: "ali") == "قبلاً گرفته شده")
    }

    // MARK: Guest progress

    @Test func guestProgressGoesToTheAccountRightAfterSignIn() async throws {
        let stats = GameStats(defaults: GameFixtures.defaults(), now: { GameFixtures.tehran("2026-11-23T10:00:00Z") })
        stats.record(DailyRecord(tries: ["مصام"], outcome: .solved, points: 100), on: stats.today)
        stats.award(40)
        stats.raiseBest(.jigsaw, to: 215)
        let f = fixture(credentials: .google(), username: "ali", stats: stats)
        defer { f.keychain.delete() }
        _ = await f.account.signIn(with: .google)
        let sent = try #require(f.stub.requests(to: "/v1/me/progress").first)
        #expect(sent.method == "PUT")
        #expect(sent.authorization == "Bearer a1")
        #expect(sent.json["points"] as? Int == 140)
        #expect(sent.json["streakDays"] as? Int == 1)
        #expect(sent.json["streakLastDate"] as? String == "2026-11-23")
        #expect(sent.json["bestByGame"] as? [String: Int] == ["daily": 100, "jigsaw": 215])
    }

    @Test func theFirstAccountToSignInOwnsThePointsOnThePhoneAndAnotherGetsNone() async {
        let stats = GameStats(defaults: GameFixtures.defaults())
        stats.award(70)
        let first = fixture(credentials: .google(), username: "ali", stats: stats)
        defer { first.keychain.delete() }
        _ = await first.account.signIn(with: .google)
        #expect(stats.owner == "00000000-0000-0000-0000-000000000009")
        #expect(first.stub.requests(to: "/v1/me/progress").count == 1)

        stats.claim(for: "someone-else")  // not the owner: nothing changes
        #expect(stats.owner == "00000000-0000-0000-0000-000000000009")
        let other = GameStats(defaults: GameFixtures.defaults())
        other.award(70)
        #expect(other.claim(for: "a") && !other.claim(for: "b"))
        let second = fixture(credentials: .google(), username: "ali", stats: other)
        defer { second.keychain.delete() }
        _ = await second.account.signIn(with: .google)  // the stub signs in as user …09, not "a"
        #expect(second.stub.requests(to: "/v1/me/progress").isEmpty)
    }

    @Test func aGuestWithNothingSendsNothing() async {
        let f = fixture(credentials: .google(), username: "ali")
        defer { f.keychain.delete() }
        _ = await f.account.signIn(with: .google)
        #expect(f.stub.requests(to: "/v1/me/progress").isEmpty)
    }

    @Test func theStreaksLastDayIsYesterdayWhenTodaysPuzzleIsNotSolvedYet() {
        let stats = GameStats(defaults: GameFixtures.defaults(), now: { GameFixtures.tehran("2026-11-23T10:00:00Z") })
        stats.record(DailyRecord(tries: ["م"], outcome: .solved, points: 100), on: stats.today.previous)
        let payload = ProgressPayload(stats: stats)
        #expect(payload.streakDays == 1)
        #expect(payload.streakLastDate == "2026-11-22")
        #expect(ProgressPayload(stats: GameStats(defaults: GameFixtures.defaults())).streakLastDate == nil)
    }

    // MARK: Username required, name limit, order

    @Test func signedInWithoutAUsernameTheActionWaitsForTheUsernameStep() async {
        let f = fixture(credentials: .google(), username: nil)
        defer { f.keychain.delete() }
        _ = await f.account.signIn(with: .google)  // signed in, no username
        var ran = 0
        f.account.require(.likes) { ran += 1 }
        #expect(ran == 0)
        #expect(f.account.prompt == .username)
        _ = await f.account.saveProfile(displayName: "", username: "niloofar")
        f.account.finishPrompt()
        #expect(ran == 1)
        f.account.require(.likes) { ran += 1 }  // now there is a username: straight through
        #expect(ran == 2)
    }

    @Test func takingBackALikeNeedsNoAccount() {
        let f = fixture(credentials: .google())
        defer { f.keychain.delete() }
        var ran = 0
        f.account.require(.likes, needed: false) { ran += 1 }
        #expect(ran == 1)
        #expect(f.account.prompt == nil)
    }

    @Test func theNameIsLimitedToThirtyCharactersOnThePhoneToo() async {
        #expect(DisplayNameRules.problem(String(repeating: "ن", count: 30)) == nil)
        #expect(DisplayNameRules.problem(String(repeating: "ن", count: 31)) == .tooLong)
        #expect(DisplayNameRules.Problem.tooLong.message == "حداکثر ۳۰ حرف")
        #expect(DisplayNameRules.problem("a\nb") == .controlChars)
        #expect(DisplayNameRules.problem("a\u{2028}b") == .controlChars)
        #expect(DisplayNameRules.problem("علی\u{200C}رضا") == nil)  // ZWNJ is part of Persian names
        #expect(DisplayNameRules.Problem.controlChars.message == "این حرف توی اسم نمی‌شه")
        #expect(DisplayNameRules.problem("") == nil)
        let f = fixture(credentials: .google(), signedIn: true)
        defer { f.keychain.delete() }
        let message = await f.account.saveProfile(displayName: String(repeating: "ن", count: 31), username: "niloofar")
        #expect(message == "حداکثر ۳۰ حرف")
        #expect(f.stub.requests.isEmpty)  // nothing was sent
    }

    @Test func aFailedNameLeavesTheUsernameUntouched() async {
        let f = fixture(credentials: .google(), signedIn: true)
        defer { f.keychain.delete() }
        f.stub.respond { request in
            switch request.path {
            case "/v1/auth/refresh": .json(200, StubJSON.session(access: "a1", refresh: "r1"))
            case "/v1/me/profile": .json(400, #"{"error":"invalid_request"}"#)
            default: .json(200, StubJSON.user(username: "niloofar"))
            }
        }
        let message = await f.account.saveProfile(displayName: "نیلوفر", username: "niloofar")
        #expect(message != nil)
        #expect(f.stub.requests(to: "/v1/me/username").isEmpty)  // not half done
    }

    @Test func theNameIsSavedBeforeTheUsername() async {
        let f = fixture(credentials: .google(), signedIn: true)
        defer { f.keychain.delete() }
        f.stub.respond { request in
            request.path == "/v1/auth/refresh" ? .json(200, StubJSON.session(access: "a1", refresh: "r1")) : .json(200, StubJSON.user(username: "ali", displayName: "علی"))
        }
        _ = await f.account.saveProfile(displayName: "علی", username: "ali")
        let order = f.stub.requests.map(\.path).filter { $0.hasPrefix("/v1/me/") }
        #expect(order == ["/v1/me/profile", "/v1/me/username"])
    }

    @Test func aSignedInPersonWhoseUserIsNotLoadedYetIsLookedUpBeforeAnythingIsAsked() async {
        let f = fixture(credentials: .google(), signedIn: true)  // a stored token, no user yet (just launched)
        defer { f.keychain.delete() }
        f.stub.respond { _ in .json(200, StubJSON.session(access: "a1", refresh: "r1", username: nil)) }
        var ran = 0
        f.account.require(.likes) { ran += 1 }
        for _ in 0..<50 where f.account.prompt == nil { try? await Task.sleep(for: .milliseconds(20)) }
        #expect(f.account.prompt == .username)  // the user turned out to have no username
        #expect(ran == 0)

        let g = fixture(credentials: .google(), signedIn: true)
        defer { g.keychain.delete() }
        g.stub.respond { _ in .json(200, StubJSON.session(access: "a1", refresh: "r1", username: "ali")) }
        var ranAgain = 0
        g.account.require(.likes) { ranAgain += 1 }
        for _ in 0..<50 where ranAgain == 0 { try? await Task.sleep(for: .milliseconds(20)) }
        #expect(ranAgain == 1 && g.account.prompt == nil)
    }

    @Test func twoQuickTapsWhileTheUserLoadsToggleOnce() async {
        let f = fixture(credentials: .google(), signedIn: true)
        defer { f.keychain.delete() }
        f.stub.respond { _ in .json(200, StubJSON.session(access: "a1", refresh: "r1", username: "ali")) }
        f.stub.delay = 0.1
        var ran = 0
        f.account.require(.likes) { ran += 1 }
        f.account.require(.likes) { ran += 1 }
        try? await Task.sleep(for: .milliseconds(500))
        #expect(ran == 1)
        #expect(f.stub.requests(to: "/v1/auth/refresh").count == 1)  // one lookup
    }
}
