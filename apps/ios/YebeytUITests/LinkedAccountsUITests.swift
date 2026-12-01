import XCTest

/// «حساب‌های وصل» in the settings, the sheet of a 409, and the line of the username step in onboarding.
final class LinkedAccountsUITests: XCTestCase {
    @MainActor private func launch(_ arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        // The address is never reached: the fake sign-in is answered on the phone.
        app.launchArguments = ["-beytFresh", "1", "-beytAPI", "http://127.0.0.1:9", "-beytSignedIn", "1"] + arguments
        app.launch()
        return app
    }

    private func element(_ app: XCUIApplication, _ identifier: String) -> XCUIElement {
        app.descendants(matching: .any)[identifier]
    }

    @MainActor func testOneSignInShowsItsHiddenAddressAndOffersTheOther() {
        let app = launch(["-beytRoute", "linked", "-beytIdentities", "apple"])
        let apple = element(app, "linkedRowApple")
        XCTAssertTrue(apple.waitForExistence(timeout: 10))
        XCTAssertTrue(apple.staticTexts["مخفی (اپل)"].exists)
        XCTAssertTrue(app.buttons["linkGoogle"].exists)
        XCTAssertFalse(app.buttons["unlinkApple"].exists, "the only sign-in can't be taken away")
        XCTAssertFalse(app.buttons["unlinkGoogle"].exists)
        save(app, "linked-one")
    }

    @MainActor func testLinkingTheOtherShowsBothRowsAndUnlinkingAsksFirst() {
        let app = launch(["-beytRoute", "linked", "-beytIdentities", "apple"])
        let link = app.buttons["linkGoogle"]
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        link.tap()
        XCTAssertTrue(element(app, "linkedRowGoogle").staticTexts["niloofar@gmail.com"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["linkGoogle"].exists)
        XCTAssertTrue(app.buttons["unlinkApple"].exists && app.buttons["unlinkGoogle"].exists)
        save(app, "linked-both")

        app.buttons["unlinkApple"].tap()
        XCTAssertTrue(app.staticTexts["unlinkTitle"].waitForExistence(timeout: 5))
        app.buttons["unlinkCancel"].tap()  // «نه» keeps both
        XCTAssertTrue(app.buttons["unlinkApple"].waitForExistence(timeout: 5))

        app.buttons["unlinkApple"].tap()
        XCTAssertTrue(app.buttons["unlinkConfirm"].waitForExistence(timeout: 5))
        app.buttons["unlinkConfirm"].tap()
        XCTAssertTrue(app.buttons["linkApple"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["unlinkGoogle"].exists, "one is left")
    }

    @MainActor func testBothRowsAtLaunchHaveTheUnlinkButtons() {
        let app = launch(["-beytRoute", "linked", "-beytIdentities", "both"])
        XCTAssertTrue(app.buttons["unlinkApple"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["unlinkGoogle"].exists)
        XCTAssertFalse(app.buttons["linkApple"].exists || app.buttons["linkGoogle"].exists)
    }

    @MainActor func testASignInOfAnotherAccountOpensTheSheetWithItsUsername() {
        let app = launch(["-beytRoute", "linked", "-beytIdentities", "apple", "-beytLinkConflict", "1"])
        app.buttons["linkGoogle"].tap()
        let message = app.staticTexts["linkConflictMessage"]
        XCTAssertTrue(message.waitForExistence(timeout: 10))
        XCTAssertTrue(message.label.contains("sara.ghazal"))
        XCTAssertTrue(app.staticTexts["linkConflictTitle"].exists)
        save(app, "link-conflict")
        app.buttons["linkConflictOk"].tap()
        XCTAssertTrue(app.buttons["linkGoogle"].waitForExistence(timeout: 5), "nothing was linked")
    }

    @MainActor func testTheUsernameStepOffersTheOtherProviderAndASwitchSkipsToFriends() {
        let app = launch(["-beytOnboarding", "username", "-beytLinkSwitches", "1"])
        let offer = app.buttons["linkExisting"]
        XCTAssertTrue(offer.waitForExistence(timeout: 10))
        XCTAssertTrue(offer.label.contains("گوگل"), "Apple signed in, so Google is the other")
        save(app, "onboarding-line")
        offer.tap()
        XCTAssertTrue(app.buttons["onbHome"].waitForExistence(timeout: 10), "on to the friends step")
        XCTAssertFalse(app.buttons["usernameDone"].exists, "the username step is skipped")
    }

    @MainActor func testLinkingOnTheUsernameStepWithoutASwitchSaysItIsLinked() {
        let app = launch(["-beytOnboarding", "username"])
        app.buttons["linkExisting"].tap()
        XCTAssertTrue(app.staticTexts["linkExistingDone"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["linkExisting"].exists)
        XCTAssertTrue(app.buttons["usernameDone"].exists, "the username step stays")
    }

    @MainActor func testASignInOfAnotherAccountOnTheUsernameStepOpensTheSheet() {
        let app = launch(["-beytOnboarding", "username", "-beytLinkConflict", "1"])
        app.buttons["linkExisting"].tap()
        let message = app.staticTexts["linkConflictMessage"]
        XCTAssertTrue(message.waitForExistence(timeout: 10))
        XCTAssertTrue(message.label.contains("sara.ghazal"))
        save(app, "onboarding-conflict")
        app.buttons["linkConflictOk"].tap()
        XCTAssertTrue(app.buttons["linkExisting"].waitForExistence(timeout: 5))
    }

    /// Kept in the test result as an attachment, to be taken out for the screenshots.
    @MainActor private func save(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
