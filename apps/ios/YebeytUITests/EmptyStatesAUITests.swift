import XCTest

/// Slice «feat/empty-states», round A (home, explore, reading): every board is reachable with `-beytEmpty <BoardName>`; each test
/// checks the title and the main button of its board and keeps a screenshot.
final class EmptyStatesAUITests: XCTestCase {
    @MainActor private func launch(_ board: String, _ extra: [String] = []) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytToday", "2026-11-23", "-beytEmpty", board] + extra
        app.launch()
        return app
    }

    @MainActor private func keepScreenshot(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    @MainActor private func waitForDisappearance(of element: XCUIElement, timeout: TimeInterval = 8) -> Bool {
        let gone = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: element)
        return XCTWaiter().wait(for: [gone], timeout: timeout) == .completed
    }

    @MainActor func testEmptyHomeFriends() {
        let app = launch("EmptyHomeFriends")
        XCTAssertTrue(app.descendants(matching: .any)["feedFollowsNobody"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["suggestionFollow-negar"].waitForExistence(timeout: 10), "the people to follow")
        let tag = app.descendants(matching: .any)["feedSuggestedTag"]
        for _ in 0..<4 where !tag.exists { app.swipeUp() }  // the requests card above pushes the feed down
        XCTAssertTrue(tag.waitForExistence(timeout: 10))
        keepScreenshot(app, "EmptyHomeFriends")
    }

    @MainActor func testEmptySearchStart() {
        let app = launch("EmptySearchStart")
        XCTAssertTrue(app.staticTexts["دنبال چی می‌گردی؟"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["searchExample-مولانا"].exists)
        XCTAssertTrue(app.buttons["searchTrending-حافظ"].exists)
        keepScreenshot(app, "EmptySearchStart")
        app.buttons["searchTrending-عشق"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["دنبال چی می‌گردی؟"]), "a chip searches")
    }

    @MainActor func testEmptySearchNone() {
        let app = launch("EmptySearchNone")
        XCTAssertTrue(app.staticTexts["چیزی پیدا نکردیم"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.buttons["پاک کن و از اول"].exists)
        keepScreenshot(app, "EmptySearchNone")
        app.buttons["پاک کن و از اول"].tap()
        XCTAssertTrue(app.staticTexts["دنبال چی می‌گردی؟"].waitForExistence(timeout: 5), "clearing goes back to the start")
    }

    @MainActor func testEmptySearchNoneSuggestsTheClosestName() {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytRoute", "search:حافض"]
        app.launch()
        let suggestion = app.buttons["searchSuggestion"]
        XCTAssertTrue(suggestion.waitForExistence(timeout: 20))
        keepScreenshot(app, "EmptySearchNone-suggestion")
        suggestion.tap()
        XCTAssertTrue(app.staticTexts["شاعرها"].waitForExistence(timeout: 10), "the suggestion is searched")
    }

    @MainActor func testEmptyLibraryNone() {
        let app = launch("EmptyLibraryNone")
        XCTAssertTrue(app.staticTexts["«شاملو» هنوز توی کتابخونه نیست"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["همه‌ی کتاب‌ها رو ببین"].exists)
        XCTAssertTrue(app.buttons["بگو کدوم شاعر رو می‌خوای"].exists)
        keepScreenshot(app, "EmptyLibraryNone")
        app.buttons["همه‌ی کتاب‌ها رو ببین"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["«شاملو» هنوز توی کتابخونه نیست"]))
    }

    @MainActor func testEmptyLibraryNoneSendsTheTextToFeedback() {
        let app = launch("EmptyLibraryNone", ["-beytFakeRecorder", "1"])
        let tell = app.buttons["بگو کدوم شاعر رو می‌خوای"]
        XCTAssertTrue(tell.waitForExistence(timeout: 10))
        tell.tap()
        XCTAssertTrue(app.staticTexts["یه ایده دارم"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "value == 'شاملو' OR label == 'شاملو'")).firstMatch.waitForExistence(timeout: 5), "the search text is in the form")
    }

    @MainActor func testEmptySectionNone() {
        let app = launch("EmptySectionNone")
        XCTAssertTrue(app.staticTexts["توی غزلیات «کوسه» نیومده"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["توی همه‌ی شعرها بگرد"].exists)
        keepScreenshot(app, "EmptySectionNone")
        app.buttons["توی همه‌ی شعرها بگرد"].tap()
        XCTAssertFalse(app.buttons["searchExample-مولانا"].exists, "it searches «کوسه»: not the start screen")
    }

    @MainActor func testEmptyNotFound() {
        let app = launch("EmptyNotFound")
        XCTAssertTrue(app.staticTexts["این صفحه پیدا نشد"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["برو به خونه"].exists)
        XCTAssertTrue(app.buttons["برگرد"].exists)
        keepScreenshot(app, "EmptyNotFound")
        app.buttons["برگرد"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["این صفحه پیدا نشد"]))
    }

    @MainActor func testEmptyPoemOffline() {
        let app = launch("EmptyPoemOffline")
        XCTAssertTrue(app.staticTexts["این شعر هنوز روی گوشیت نیست"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["دوباره"].exists)
        XCTAssertTrue(app.buttons["دیوان حافظ"].exists && app.buttons["رباعیات خیام"].exists && app.buttons["دوبیتی‌های باباطاهر"].exists)
        keepScreenshot(app, "EmptyPoemOffline")
        app.buttons["رباعیات خیام"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["این شعر هنوز روی گوشیت نیست"]), "the reader closes for the book")
    }

    @MainActor func testEmptyReaderLoadingGivesDobareAfterTenSeconds() {
        let app = launch("EmptyReaderLoading")
        let loading = app.otherElements["readerLoading"]
        XCTAssertTrue(loading.waitForExistence(timeout: 10))
        keepScreenshot(app, "EmptyReaderLoading")
        XCTAssertTrue(app.buttons["دوباره"].waitForExistence(timeout: 14), "after ten seconds")
        keepScreenshot(app, "EmptyReaderLoading-slow")
    }

    @MainActor func testEmptyOffline() {
        let app = launch("EmptyOffline")
        XCTAssertTrue(app.staticTexts["اینترنت نیست"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["دوباره"].exists)
        XCTAssertTrue(app.buttons["خوندن"].exists && app.buttons["بازی‌های تکی"].exists && app.buttons["دیوانت"].exists)
        keepScreenshot(app, "EmptyOffline")
        app.buttons["بازی‌های تکی"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["اینترنت نیست"]), "the chip opens the games tab")
    }
}
