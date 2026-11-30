import XCTest

/// Slice «feat/empty-states», round B (games): every board is reachable with `-beytEmpty <BoardName>`; each test checks the title
/// and the main button of its board and keeps a screenshot.
final class EmptyStatesBUITests: XCTestCase {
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

    @MainActor func testEmptyDailyDone() {
        let app = launch("EmptyDailyDone")
        XCTAssertTrue(app.staticTexts["امروز رو حل کردی!"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.staticTexts["معمای امروز"].exists, "the game's name is in the header")
        XCTAssertTrue(app.staticTexts["با ۲ فرصت. رشته‌ات شد ۸ روز، فردا هم بیا که نشکنه."].exists)
        XCTAssertEqual(app.staticTexts["dailyCountdown"].label, "۱۲:۰۰:۰۰", "-beytToday fixes the clock at noon in Tehran")
        XCTAssertTrue(app.staticTexts["dailyDoneFriends"].waitForExistence(timeout: 10), "the three friends the phone already knows of")
        XCTAssertTrue(app.buttons["کل بیت رو بخون"].exists)
        keepScreenshot(app, "EmptyDailyDone")
        app.buttons["یه بازی دیگه"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["امروز رو حل کردی!"]), "the catalog opens")
    }

    @MainActor func testEmptyDailyDoneOpensTheCouplet() {
        let app = launch("EmptyDailyDone")
        XCTAssertTrue(app.buttons["کل بیت رو بخون"].waitForExistence(timeout: 15))
        app.buttons["کل بیت رو بخون"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["dailyCountdown"], timeout: 10) || app.buttons["بستن"].waitForExistence(timeout: 10), "the reader opens over it")
    }

    @MainActor func testEmptyDailyMissing() {
        let app = launch("EmptyDailyMissing")
        XCTAssertTrue(app.staticTexts["معمای امروز هنوز نرسیده"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.staticTexts["معمای امروز"].exists)
        XCTAssertTrue(app.buttons["دوباره"].exists)
        XCTAssertTrue(app.buttons["تا اون موقع یه جورچین بزن"].exists)
        keepScreenshot(app, "EmptyDailyMissing")
    }

    @MainActor func testEmptyGameFailed() {
        let app = launch("EmptyGameFailed")
        XCTAssertTrue(app.staticTexts["گوش کن اینترنت می‌خواد"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.buttons["دوباره"].exists)
        let chips = app.otherElements["emptyChips"]
        for game in ["جورچین بیت", "حدس شاعر", "مصراع دوم"] { XCTAssertTrue(chips.buttons[game].exists, game) }
        keepScreenshot(app, "EmptyGameFailed")
        chips.buttons["حدس شاعر"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["گوش کن اینترنت می‌خواد"], timeout: 10), "a chip opens that game")
    }

    @MainActor func testEmptyBoardNoPoints() {
        let app = launch("EmptyBoardNoPoints")
        XCTAssertTrue(app.staticTexts["هنوز توی لیگ نیستی"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["بزن بریم"].exists)
        keepScreenshot(app, "EmptyBoardNoPoints")
        app.buttons["بزن بریم"].tap()
        XCTAssertTrue(app.buttons["gameClose"].waitForExistence(timeout: 10), "a game opens")
    }

    @MainActor func testEmptyBoardNoFriends() {
        let app = launch("EmptyBoardNoFriends")
        XCTAssertTrue(app.staticTexts["رده‌بندی دوستات خالیه"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["پیدا کردن دوست"].exists)
        XCTAssertTrue(app.buttons["دعوت با لینک"].exists)
        keepScreenshot(app, "EmptyBoardNoFriends")
    }

    @MainActor func testEmptyBoardNewWeek() {
        let app = launch("EmptyBoardNewWeek")
        XCTAssertTrue(app.staticTexts["هفته‌ی تازه شروع شد"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["بزن بریم"].exists)
        keepScreenshot(app, "EmptyBoardNewWeek")
    }

    @MainActor func testEmptyBadges() {
        let app = launch("EmptyBadges")
        XCTAssertTrue(app.staticTexts["اولین نشانت یه بازی فاصله داره"].waitForExistence(timeout: 15))
        let count = app.staticTexts["badgeCount"].label
        XCTAssertTrue(count.contains("۰") && count.contains("۴"), "none of four earned: \(count)")
        XCTAssertTrue(app.otherElements["lockedBadges"].exists)
        XCTAssertTrue(app.buttons["اولین جورچین رو بزن"].exists)
        keepScreenshot(app, "EmptyBadges")
        app.buttons["اولین جورچین رو بزن"].tap()
        XCTAssertTrue(app.buttons["gameClose"].waitForExistence(timeout: 10), "the first jigsaw opens")
    }

    @MainActor func testEmptyLobbyNoFriends() {
        let app = launch("EmptyLobbyNoFriends")
        XCTAssertTrue(app.staticTexts["هنوز دوستی توی یه بیت نداری"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["لینک بازی رو بفرست"].exists)
        XCTAssertTrue(app.buttons["پیدا کردن دوست"].exists)
        keepScreenshot(app, "EmptyLobbyNoFriends")
    }

    @MainActor func testEmptyGamesFriends() {
        let app = launch("EmptyGamesFriends")
        XCTAssertTrue(app.staticTexts["نوبت هیچ‌کس نیست"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["مشاعره با یه دوست"].exists)
        keepScreenshot(app, "EmptyGamesFriends")
        app.buttons["مشاعره با یه دوست"].tap()
        XCTAssertTrue(app.buttons["lobbyGame-mosh"].waitForExistence(timeout: 10), "the lobby opens with مشاعره chosen")
        XCTAssertTrue(app.buttons["lobbyGame-mosh"].isSelected)
    }

    @MainActor func testEmptyChallengeGone() {
        let app = launch("EmptyChallengeGone")
        XCTAssertTrue(app.staticTexts["این چالش تموم شده"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.staticTexts["7KQ2"].exists, "the code is on the card")
        XCTAssertTrue(app.buttons["خودت یه چالش بساز"].exists)
        XCTAssertTrue(app.buttons["برو به بازی‌ها"].exists)
        keepScreenshot(app, "EmptyChallengeGone")
        app.buttons["برو به بازی‌ها"].tap()
        XCTAssertTrue(waitForDisappearance(of: app.staticTexts["این چالش تموم شده"]))
    }
}
