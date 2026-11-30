import XCTest

/// «فال حافظ»: every board is reachable with `-beytRoute fal|fal-result|fal-ghazal|fal-share|fal-history`; the hold, the early
/// release, the history and the network being off are checked on the intro.
final class FalUITests: XCTestCase {
    @MainActor private func launch(_ route: String, _ extra: [String] = []) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytToday", "2026-11-23", "-beytRoute", route] + extra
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

    @MainActor func testTheIntroHasTheWordsTheRingAndNoFriendButton() {
        let app = launch("fal")
        XCTAssertTrue(any(app, "falRing").waitForExistence(timeout: 15))
        XCTAssertTrue(any(app, "falWish").exists)
        XCTAssertTrue(any(app, "falWish").label.contains("ای حافظ شیرازی"))
        XCTAssertFalse(app.buttons["با یه دوست فال بگیر"].exists, "the fal with a friend is a later slice")
        shot(app, "FalIntro")
    }

    @MainActor func testHoldingTheRingForTwoSecondsOpensTheResultAndAddsItToTheHistory() {
        let app = launch("fal", ["-beytFalPoem", "255"])
        let ring = any(app, "falRing")
        XCTAssertTrue(ring.waitForExistence(timeout: 15))
        ring.press(forDuration: 3)
        XCTAssertTrue(any(app, "falResult").waitForExistence(timeout: 10))
        XCTAssertTrue(any(app, "falCouplet").label.contains("یوسفِ گم‌گشته"), any(app, "falCouplet").label)
        shot(app, "FalResult")
        app.buttons["falAgain"].tap()
        XCTAssertTrue(any(app, "falRing").waitForExistence(timeout: 10))
        app.buttons["falHistory"].tap()
        XCTAssertTrue(app.buttons["falRow"].waitForExistence(timeout: 10))
        XCTAssertEqual(app.buttons.matching(identifier: "falRow").count, 1)
        XCTAssertTrue(app.buttons["falRow"].label.contains("غزل ۲۵۵"), app.buttons["falRow"].label)
        app.buttons["falRow"].tap()
        XCTAssertTrue(any(app, "falResult").waitForExistence(timeout: 10), "a row opens that fal's result")
    }

    @MainActor func testLettingGoEarlyKeepsTheIntroAndLeavesNoHistory() {
        let app = launch("fal")
        let ring = any(app, "falRing")
        XCTAssertTrue(ring.waitForExistence(timeout: 15))
        ring.press(forDuration: 0.8)
        sleep(1)
        XCTAssertTrue(any(app, "falWish").exists, "the intro is back")
        XCTAssertFalse(any(app, "falResult").exists)
        app.buttons["falHistory"].tap()
        XCTAssertTrue(app.staticTexts["هنوز فالی نگرفتی"].waitForExistence(timeout: 10), "nothing was taken")
    }

    @MainActor func testTheOpeningScreenShowsTheRingPartWayFull() {
        let app = launch("fal-opening")
        XCTAssertTrue(any(app, "falOpening").waitForExistence(timeout: 15))
        XCTAssertTrue(app.staticTexts["۷۰٪"].exists)
        shot(app, "FalOpening")
    }

    @MainActor func testTheResultShowsTheReadingAndTheButtons() {
        let app = launch("fal-result", ["-beytFalPoem", "255"])
        XCTAssertTrue(any(app, "falResult").waitForExistence(timeout: 15))
        XCTAssertTrue(any(app, "falReading").exists)
        XCTAssertTrue(app.buttons["falWhole"].exists)
        XCTAssertTrue(app.buttons["falKeep"].exists)
        XCTAssertTrue(app.buttons["falShare"].exists)
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@ AND label CONTAINS %@", "امروز", "آذر")).firstMatch.waitForExistence(timeout: 5), "the day line")
    }

    @MainActor func testKeepingTheCoupletMarksTheButton() {
        let app = launch("fal-result", ["-beytFalPoem", "255"])
        let keep = app.buttons["falKeep"]
        XCTAssertTrue(keep.waitForExistence(timeout: 15))
        XCTAssertFalse(keep.isSelected)
        keep.tap()
        XCTAssertTrue(keep.waitForExistence(timeout: 5))
        XCTAssertTrue(keep.isSelected)
    }

    @MainActor func testTheWholeGhazalMarksTheFalCouplet() {
        let app = launch("fal-ghazal", ["-beytFalPoem", "255"])
        XCTAssertTrue(any(app, "readerTitle").waitForExistence(timeout: 15))
        XCTAssertEqual(any(app, "readerTitle").label, "کل غزل")
        XCTAssertTrue(any(app, "readerSubtitle").label.contains("فال تو"))
        XCTAssertTrue(any(app, "couplet-0").waitForExistence(timeout: 5))
        XCTAssertTrue(any(app, "couplet-0").label.contains("بیتِ فالت"), any(app, "couplet-0").label)
        shot(app, "FalGhazal")
    }

    @MainActor func testTheShareCardAndItsFourWays() {
        let app = launch("fal-share", ["-beytFalPoem", "255", "-beytAPI", "http://127.0.0.1:9"])
        XCTAssertTrue(any(app, "falCard").waitForExistence(timeout: 15))
        for id in ["falChannelStory", "falChannelMessages", "falChannelSave", "falChannelMore"] { XCTAssertTrue(app.buttons[id].exists, id) }
        shot(app, "FalShare")
        app.buttons["falChannelMessages"].tap()
        XCTAssertTrue(any(app, "gateTitle").waitForExistence(timeout: 10), "a guest is asked for an account")
    }

    @MainActor func testTheHistoryListsSeededFalsNewestFirst() {
        let app = launch("fal-history", ["-beytSeedFals", "4"])
        XCTAssertTrue(app.buttons["falRow"].firstMatch.waitForExistence(timeout: 15))
        XCTAssertEqual(app.buttons.matching(identifier: "falRow").count, 4)
        XCTAssertTrue(app.buttons.matching(identifier: "falRow").firstMatch.label.contains("امروز"))
        shot(app, "FalHistory")
    }

    @MainActor func testWithNoFalsTheHistoryIsEmptyAndTheButtonGoesToTheIntro() {
        let app = launch("fal-history")
        XCTAssertTrue(app.staticTexts["هنوز فالی نگرفتی"].waitForExistence(timeout: 15))
        shot(app, "EmptyFalHistory")
        app.buttons["یه فال بگیر"].tap()
        XCTAssertTrue(any(app, "falRing").waitForExistence(timeout: 10))
    }

    @MainActor func testTheCardOnTheExploreTabOpensTheIntro() {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytTab", "explore"]
        app.launch()
        XCTAssertTrue(app.buttons["fal"].waitForExistence(timeout: 15))
        app.buttons["fal"].tap()
        XCTAssertTrue(any(app, "falRing").waitForExistence(timeout: 10))
        app.buttons["falClose"].tap()
        XCTAssertTrue(app.buttons["fal"].waitForExistence(timeout: 10))
    }

    @MainActor func testTheWholeFalWorksWithTheNetworkOff() {
        let app = launch("fal", ["-beytAPI", "http://127.0.0.1:9", "-beytFalPoem", "255"])
        let ring = any(app, "falRing")
        XCTAssertTrue(ring.waitForExistence(timeout: 15))
        ring.press(forDuration: 3)
        XCTAssertTrue(any(app, "falResult").waitForExistence(timeout: 10))
        XCTAssertTrue(any(app, "falReading").exists, "the readings are bundled")
        XCTAssertTrue(any(app, "falCouplet").exists)
    }
}
