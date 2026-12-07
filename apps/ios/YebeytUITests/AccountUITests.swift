import XCTest

final class AccountUITests: XCTestCase {
    @MainActor private func launch(_ arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        // The address is never reached: nothing here signs in for real.
        app.launchArguments = ["-beytFresh", "1", "-beytAPI", "http://127.0.0.1:9"] + arguments
        app.launch()
        return app
    }

    @MainActor func testOnboardingLeadsToTheHomeScreenWithoutAnAccount() {
        let app = launch(["-beytOnboarding", "welcome"])
        let start = app.buttons["onbStart"]
        XCTAssertTrue(start.waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["onbHaveAccount"].exists)
        start.tap()

        let poet = app.buttons["poet-hafez"]  // the taste step
        XCTAssertTrue(poet.waitForExistence(timeout: 5))
        XCTAssertFalse(poet.isSelected)
        poet.tap()
        XCTAssertTrue(poet.isSelected)
        app.buttons["mood-love"].tap()
        app.buttons["onbNext"].tap()

        XCTAssertTrue(app.buttons["onbCheck"].waitForExistence(timeout: 5))  // the first game
        app.buttons["onbSkip"].tap()

        XCTAssertTrue(app.buttons["onbNoAccount"].waitForExistence(timeout: 5))  // the account step
        XCTAssertTrue(app.buttons["signInApple"].exists && app.buttons["signInGoogle"].exists)
        app.buttons["onbNoAccount"].tap()

        XCTAssertTrue(app.buttons["dailyCouplet"].waitForExistence(timeout: 10))  // home
        XCTAssertFalse(app.buttons["onbStart"].exists)
    }

    @MainActor func testSkipOnTheTasteStepGoesOneStepOn() {
        let app = launch(["-beytOnboarding", "taste"])
        app.buttons["onbSkip"].tap()
        XCTAssertTrue(app.buttons["onbCheck"].waitForExistence(timeout: 5))
    }

    @MainActor func testTheGateAppearsOnLikeForAGuestAndLaterLeavesTheCoupletUnliked() {
        let app = launch([])
        let like = app.buttons["پسند"]
        XCTAssertTrue(like.waitForExistence(timeout: 10))
        like.tap()
        let title = app.staticTexts["gateTitle"]
        XCTAssertTrue(title.waitForExistence(timeout: 5))
        XCTAssertTrue(title.label.contains("پسند و بازنشر"))
        XCTAssertTrue(app.buttons["signInApple"].exists && app.buttons["signInGoogle"].exists)
        app.buttons["gateLater"].tap()
        XCTAssertTrue(waitForDisappearance(of: title))
        XCTAssertFalse(app.buttons["پسند"].isSelected)
    }

    @MainActor func testTheMessagesTabShowsAGuestWhyItNeedsAnAccountAndNotNowGoesHome() {
        let app = launch([])
        XCTAssertTrue(app.buttons["dailyCouplet"].waitForExistence(timeout: 10))
        app.buttons["پیام‌ها"].tap()
        XCTAssertTrue(app.staticTexts["پیام‌ها مال دوستاست"].waitForExistence(timeout: 5), "the tab itself says it, there is no gate")
        XCTAssertFalse(app.staticTexts["gateTitle"].exists)
        XCTAssertTrue(app.buttons["پیام‌ها"].isSelected)
        app.buttons["فعلاً نه"].tap()
        XCTAssertTrue(app.buttons["dailyCouplet"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["خونه"].isSelected)
    }

    @MainActor func testASignedInPersonLikesWithoutTheGate() {
        let app = launch(["-beytSignedIn", "1"])
        let like = app.buttons["پسند"]
        XCTAssertTrue(like.waitForExistence(timeout: 10))
        like.tap()
        XCTAssertTrue(app.buttons["پسند"].isSelected)
        XCTAssertFalse(app.staticTexts["gateTitle"].exists)
    }

    @MainActor func testTheUsernameStepShowsAvailabilityAndTheInviteLink() {
        let app = launch(["-beytOnboarding", "username", "-beytSignedIn", "1"])
        XCTAssertTrue(app.staticTexts["usernameAvailable"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["usernameDone"].isEnabled)
        let field = app.textFields["username"]
        field.tap()
        field.typeText("x")  // «niloofarx»: the stand-in server says every name is free
        XCTAssertTrue(app.staticTexts["usernameAvailable"].waitForExistence(timeout: 5))
        field.typeText("!")  // not an allowed character
        XCTAssertTrue(app.staticTexts["usernameProblem"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["usernameDone"].isEnabled)
    }

    @MainActor private func waitForDisappearance(of element: XCUIElement, timeout: TimeInterval = 5) -> Bool {
        let gone = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: element)
        return XCTWaiter().wait(for: [gone], timeout: timeout) == .completed
    }

    // MARK: Demo sign-in (App Review)

    /// The fake server (`-beytPlayStub 1`) accepts `demo.apple` with `debug-demo-password` and refuses anything else.
    @MainActor func testTheDemoButtonIsInPlainSightUnderAppleAndGoogleAndTheSheetSignsInTheTester() {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytPlayStub", "1", "-beytGate", "messages"]
        app.launch()
        let demo = app.buttons["signInDemo"]
        XCTAssertTrue(demo.waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["signInApple"].exists && app.buttons["signInGoogle"].exists)
        XCTAssertGreaterThanOrEqual(demo.frame.height, 44)
        XCTAssertGreaterThan(demo.frame.minY, app.buttons["signInGoogle"].frame.maxY - 1, "under the two provider buttons")
        demo.tap()

        let username = app.textFields["demoUsername"]
        XCTAssertTrue(username.waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["demoSubmit"].isEnabled)  // nothing typed yet
        username.tap()
        username.typeText("demo.apple")
        let password = app.secureTextFields["demoPassword"]
        password.tap()
        password.typeText("wrong-password")
        app.buttons["demoSubmit"].tap()
        XCTAssertTrue(app.staticTexts["demoError"].waitForExistence(timeout: 5))

        password.tap()
        password.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: "wrong-password".count) + "debug-demo-password")
        app.buttons["demoSubmit"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.otherElements["demoSheet"]))
        XCTAssertFalse(app.staticTexts["gateTitle"].exists)  // the gate is done: the account exists
    }

    /// The reviewer's path: the guest's پیام‌ها tab. The keyboard must not close the sheet, and the inbox follows without a relaunch.
    @MainActor func testTheDemoSheetOfTheGuestInboxStaysOpenWhileTypingAndLeadsToTheInbox() {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytPlayStub", "1", "-beytTab", "messages"]
        app.launch()
        let demo = app.buttons["signInDemo"]
        XCTAssertTrue(demo.waitForExistence(timeout: 10))
        demo.tap()
        let username = app.textFields["demoUsername"]
        XCTAssertTrue(username.waitForExistence(timeout: 5))
        username.tap()
        username.typeText("demo.apple")
        let password = app.secureTextFields["demoPassword"]
        XCTAssertTrue(password.exists, "the sheet is still open with the keyboard up")
        password.tap()
        password.typeText("debug-demo-password")
        app.buttons["demoSubmit"].tap()
        XCTAssertTrue(waitForDisappearance(of: username))
        XCTAssertTrue(waitForDisappearance(of: demo))  // the guest page gave way to the signed-in inbox
        let shot = XCTAttachment(screenshot: app.screenshot())
        shot.lifetime = .keepAlways
        add(shot)
    }
}
