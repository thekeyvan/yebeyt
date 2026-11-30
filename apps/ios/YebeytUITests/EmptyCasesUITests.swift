import XCTest

/// The cases nobody handled: each shows a line and a way out, never a blank screen.
final class EmptyCasesUITests: XCTestCase {
    @MainActor private func launch(_ arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytToday", "2026-11-23"] + arguments
        app.launch()
        return app
    }

    @MainActor private func waitForDisappearance(of element: XCUIElement, timeout: TimeInterval = 8) -> Bool {
        let gone = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: element)
        return XCTWaiter().wait(for: [gone], timeout: timeout) == .completed
    }

    @MainActor func testAMissingDailyPuzzleSaysSoAndCanBeClosed() {
        let app = launch(["-beytRoute", "daily", "-beytDailyMissing", "1"])
        XCTAssertTrue(app.staticTexts["معمای امروز هنوز نرسیده"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["دوباره"].exists)
        XCTAssertTrue(app.buttons["تا اون موقع یه جورچین بزن"].exists)
        app.buttons["gameClose"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["معمای امروز هنوز نرسیده"]))
    }

    @MainActor func testAJigsawRoundThatCannotBeMadeSaysSoAndCanBeClosed() {
        let app = launch(["-beytRoute", "jigsaw", "-beytJigsawFails", "1"])
        XCTAssertTrue(app.staticTexts["این بازی الان باز نشد"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["دوباره"].exists)
        app.buttons["gameClose"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["این بازی الان باز نشد"]))
    }

    @MainActor func testAnUnknownBookSaysSoAndGoesHome() {
        let app = launch(["-beytRoute", "book:/nope"])
        XCTAssertTrue(app.staticTexts["این صفحه پیدا نشد"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["back"].exists, "there is always a way back")
        app.buttons["برو به خونه"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["این صفحه پیدا نشد"]))
    }
}
