import XCTest

/// The فال دونفره with the phone answering for the server and the fake live socket playing the other player (Sara holds half a
/// second after I do and keeps holding until I let go; the divan opens two seconds after both hold).
final class FalPairUITests: XCTestCase {
    @MainActor private func launch(_ route: String?, _ extra: [String] = [], signedIn: Bool = true) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytToday", "2026-11-23", "-beytAPI", "http://127.0.0.1:9", "-beytFalPoem", "255", "-beytLive", "1"]
            + (signedIn ? ["-beytSignedIn", "1"] : []) + (route.map { ["-beytRoute", $0] } ?? []) + extra
        app.launch()
        return app
    }

    @MainActor private func shot(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func any(_ app: XCUIApplication, _ id: String) -> XCUIElement { app.descendants(matching: .any)[id] }

    @MainActor func testTheIntroOffersTheFriendFalAndAGuestIsAskedForAnAccount() {
        let app = launch("fal", signedIn: false)
        XCTAssertTrue(app.buttons["falWithFriend"].waitForExistence(timeout: 15))
        app.buttons["falWithFriend"].tap()
        XCTAssertTrue(any(app, "gateTitle").waitForExistence(timeout: 10))
        XCTAssertFalse(any(app, "falFriend").exists)
    }

    @MainActor func testTheFriendListHasOnlyFriendsWhoCanPlayAndInvitingOpensThePair() {
        let app = launch("fal")
        app.buttons["falWithFriend"].tap()
        XCTAssertTrue(any(app, "falFriend").waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["falFriend-sara.ghazal"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["falFriend-yebeyt"].exists, "«یه بیت» can't play")
        XCTAssertFalse(app.buttons["falInvite"].isEnabled)
        shot(app, "FalFriend-empty")
        app.buttons["falFriend-sara.ghazal"].tap()
        XCTAssertTrue(app.buttons["falFriend-sara.ghazal"].isSelected)
        shot(app, "FalFriend")
        app.buttons["falInvite"].tap()
        XCTAssertTrue(any(app, "falPairRing").waitForExistence(timeout: 10))
        app.buttons["falClose"].tap()
        XCTAssertTrue(any(app, "falFriend").waitForExistence(timeout: 10), "closing goes back to the list")
    }

    @MainActor func testTheLinkOffersTheShareRow() {
        let app = launch("fal-friend")
        XCTAssertTrue(app.buttons["falLink"].waitForExistence(timeout: 10))
        app.buttons["falLink"].tap()
        XCTAssertTrue(app.buttons["copyLink"].waitForExistence(timeout: 5))
        app.buttons["copyLink"].tap()
        XCTAssertTrue(app.buttons["falWaitLink"].waitForExistence(timeout: 10), "the link game was made")
    }

    @MainActor func testThePairShowsBothRingsHalfWayAndWaitsForTheServer() {
        let app = launch("fal-pair", ["-beytFalHold", "35"])
        XCTAssertTrue(any(app, "falPairRing").waitForExistence(timeout: 15))
        XCTAssertTrue(any(app, "falTheirs").exists && any(app, "falMine").exists)
        XCTAssertTrue(any(app, "falTheirs").label.contains("سارا"))
        shot(app, "FalPair")
    }

    @MainActor func testHoldingTogetherOpensTheResultThenTheChatCard() {
        let app = launch("fal-pair")
        let ring = any(app, "falPairRing")
        XCTAssertTrue(ring.waitForExistence(timeout: 15))
        ring.press(forDuration: 4)
        XCTAssertTrue(any(app, "falResult").waitForExistence(timeout: 10))
        XCTAssertTrue(any(app, "falPairFaces").exists)
        XCTAssertTrue(any(app, "falCouplet").label.contains("یوسفِ گم‌گشته"), any(app, "falCouplet").label)
        shot(app, "FalPairResult")
        app.buttons["falToMessages"].tap()
        let card = app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH %@", "falCard-")).firstMatch
        XCTAssertTrue(card.waitForExistence(timeout: 15), "the chat has the fal card")
        shot(app, "FalChatCard")
        app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "falCardOpen-")).firstMatch.tap()
        XCTAssertTrue(any(app, "falResult").waitForExistence(timeout: 10), "«ببین» opens the result")
    }

    @MainActor func testLettingGoEarlyKeepsThePair() {
        let app = launch("fal-pair")
        let ring = any(app, "falPairRing")
        XCTAssertTrue(ring.waitForExistence(timeout: 15))
        ring.press(forDuration: 1.2)  // Sara joined at 0.5 s: letting go resets both
        sleep(1)
        XCTAssertFalse(any(app, "falResult").exists)
        XCTAssertTrue(ring.exists)
    }

    @MainActor func testTheFalIsInTheHistory() {
        let app = launch("fal-pair")
        any(app, "falPairRing").press(forDuration: 4)
        XCTAssertTrue(any(app, "falResult").waitForExistence(timeout: 10))
        app.buttons["falClose"].tap()
        XCTAssertTrue(app.buttons["fal"].waitForExistence(timeout: 10))
        app.buttons["fal"].tap()
        XCTAssertTrue(app.buttons["falHistory"].waitForExistence(timeout: 10))
        app.buttons["falHistory"].tap()
        XCTAssertTrue(app.buttons["falRow"].waitForExistence(timeout: 10), "the pair fal is in the history")
    }

    @MainActor func testTheInvitationCardJoinsAndOpensThePair() {
        let app = launch("chat:aryan")
        let go = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "falInviteGo-")).firstMatch
        XCTAssertTrue(go.waitForExistence(timeout: 15))
        shot(app, "FalInviteCard")
        go.tap()
        XCTAssertTrue(any(app, "falPairRing").waitForExistence(timeout: 10))
        XCTAssertTrue(any(app, "falTheirs").label.contains("آرین"))
    }
}
