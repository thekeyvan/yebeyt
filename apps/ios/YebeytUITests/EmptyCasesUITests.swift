import XCTest

/// The cases nobody handled: each shows a line and a way out, never a blank screen.
final class EmptyCasesUITests: XCTestCase {
    @MainActor private func launch(_ arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytToday", "2026-11-23"] + arguments
        app.launch()
        return app
    }

    @MainActor func testAMissingDailyPuzzleSaysSoAndCanBeClosed() {
        let app = launch(["-beytRoute", "daily", "-beytDailyMissing", "1"])
        XCTAssertTrue(app.staticTexts["معمای امروز هنوز نرسیده"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["دوباره"].exists)
        XCTAssertTrue(app.buttons["تا اون موقع یه جورچین بزن"].exists)
        app.buttons["gameClose"].tap()
        XCTAssertFalse(app.staticTexts["معمای امروز هنوز نرسیده"].waitForExistence(timeout: 3))
    }

    @MainActor func testAJigsawRoundThatCannotBeMadeSaysSoAndCanBeClosed() {
        let app = launch(["-beytRoute", "jigsaw", "-beytJigsawFails", "1"])
        XCTAssertTrue(app.staticTexts["این بازی الان باز نشد"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["دوباره"].exists)
        app.buttons["gameClose"].tap()
        XCTAssertFalse(app.staticTexts["این بازی الان باز نشد"].waitForExistence(timeout: 3))
    }

    @MainActor func testAnUnknownBookSaysSoAndGoesHome() {
        let app = launch(["-beytRoute", "book:/nope"])
        XCTAssertTrue(app.staticTexts["این صفحه پیدا نشد"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["back"].exists, "there is always a way back")
        app.buttons["برو به خونه"].tap()
        XCTAssertFalse(app.staticTexts["این صفحه پیدا نشد"].waitForExistence(timeout: 3))
    }
}
