import XCTest

/// Slice «feat/empty-states», round C (friends, messages, me): every board is reachable with `-beytEmpty <BoardName>`; each test
/// checks the title and the main button of its board and keeps a screenshot.
final class EmptyStatesCUITests: XCTestCase {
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

    @MainActor func testEmptyPeopleNone() {
        let app = launch("EmptyPeopleNone")
        XCTAssertTrue(app.staticTexts["کسی با @nilou_r نیست"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["لینک دعوت رو بفرست"].exists)
        keepScreenshot(app, "EmptyPeopleNone")
        app.buttons["لینک دعوت رو بفرست"].tap()
        XCTAssertTrue(app.staticTexts["inviteLink"].waitForExistence(timeout: 10), "the invite screen opens")
    }

    @MainActor func testEmptyRequests() {
        let app = launch("EmptyRequests")
        XCTAssertTrue(app.staticTexts["درخواستی نداری"].waitForExistence(timeout: 15))
        keepScreenshot(app, "EmptyRequests")
        app.buttons["پیدا کردن دوست"].tap()
        XCTAssertTrue(app.textFields["نام کاربری…"].waitForExistence(timeout: 10) || app.otherElements["peopleSearch"].waitForExistence(timeout: 10), "the people search opens")
    }

    @MainActor func testEmptyFriends() {
        let app = launch("EmptyFriends")
        XCTAssertTrue(app.staticTexts["هنوز دوستی نداری"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["پیدا کردن دوست"].exists)
        XCTAssertTrue(app.buttons["دعوت با لینک"].exists)
        keepScreenshot(app, "EmptyFriends")
        app.buttons["دعوت با لینک"].tap()
        XCTAssertTrue(app.staticTexts["inviteLink"].waitForExistence(timeout: 10))
    }

    @MainActor func testEmptyInbox() {
        let app = launch("EmptyInbox")
        XCTAssertTrue(app.staticTexts["هنوز گفتگویی نداری"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["دوستاتو پیدا کن"].exists)
        XCTAssertTrue(app.buttons["دعوت با لینک"].exists)
        XCTAssertTrue(app.buttons["inboxCompose"].exists)
        keepScreenshot(app, "EmptyInbox")
        app.buttons["دوستاتو پیدا کن"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["contactsAsk"].waitForExistence(timeout: 10), "«دوستاتو پیدا کن» opens «از مخاطبات», which has its own way on to the search")
    }

    @MainActor func testEmptyInboxGuestShowsTheScreenInsteadOfTheGate() {
        let app = launch("EmptyInboxGuest")
        XCTAssertTrue(app.staticTexts["پیام‌ها مال دوستاست"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["signInApple"].exists)
        XCTAssertTrue(app.buttons["signInGoogle"].exists)
        keepScreenshot(app, "EmptyInboxGuest")
        app.buttons["فعلاً نه"].tap()
        XCTAssertTrue(app.otherElements["inboxGuest"].waitForNonExistence(timeout: 8), "the home opens")
    }

    @MainActor func testTheMessagesTabOpensForAGuestWithoutAGate() {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1"]
        app.launch()
        app.buttons["پیام‌ها"].tap()
        XCTAssertTrue(app.staticTexts["پیام‌ها مال دوستاست"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.staticTexts["gateTitle"].exists)
    }

    @MainActor func testEmptyChatNew() {
        let app = launch("EmptyChatNew")
        XCTAssertTrue(app.staticTexts["اولین پیام رو تو بده"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["startCouplet"].exists)
        XCTAssertTrue(app.buttons["startMosh"].exists)
        XCTAssertTrue(app.buttons["startFal"].exists)
        keepScreenshot(app, "EmptyChatNew")
        app.buttons["startFal"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["falPair"].waitForExistence(timeout: 10), "the starter opens the pair fal")
    }

    @MainActor func testEmptyPickerSheetOffersTodaysCouplet() {
        let app = launch("EmptyPickerSheet")
        XCTAssertTrue(app.buttons["startCouplet"].waitForExistence(timeout: 15))
        app.buttons["startCouplet"].tap()
        XCTAssertTrue(app.staticTexts["دیوانت هنوز خالیه"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["pickToday"].waitForExistence(timeout: 10))
        keepScreenshot(app, "EmptyPickerSheet")
        app.buttons["pickToday"].tap()
        XCTAssertTrue(app.buttons["pickerSend"].waitForExistence(timeout: 5), "it goes on to the note and «بفرست»")
    }

    @MainActor func testEmptySharedDivan() {
        let app = launch("EmptySharedDivan")
        XCTAssertTrue(app.staticTexts["هنوز بیتی اینجا نیست"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["اولین بیت رو بذار"].exists)
        keepScreenshot(app, "EmptySharedDivan")
        app.buttons["اولین بیت رو بذار"].tap()
        XCTAssertTrue(app.textFields["pickerSearch"].waitForExistence(timeout: 10) || app.staticTexts["دیوانت هنوز خالیه"].waitForExistence(timeout: 10), "the picker opens")
    }

    @MainActor func testEmptyDivan() {
        let app = launch("EmptyDivan")
        XCTAssertTrue(app.staticTexts["دیوانت هنوز خالیه"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["بیت امروز رو ببین"].exists)
        XCTAssertTrue(app.buttons["برو کاوش"].exists)
        keepScreenshot(app, "EmptyDivan")
        app.buttons["برو کاوش"].tap()
        XCTAssertTrue(app.staticTexts["divanCount"].waitForNonExistence(timeout: 8), "the explore tab opens")
    }

    @MainActor func testEmptyDivanNone() {
        let app = launch("EmptyDivanNone")
        XCTAssertTrue(app.staticTexts["توی دیوانت «ماه» نیست"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["توی همه‌ی شعرها بگرد"].exists)
        keepScreenshot(app, "EmptyDivanNone")
        app.buttons["پاک کن"].tap()
        XCTAssertTrue(app.staticTexts["توی دیوانت «ماه» نیست"].waitForNonExistence(timeout: 8), "the field is cleared")
    }

    @MainActor func testEmptyDivanNoneSearchesEverything() {
        let app = launch("EmptyDivanNone")
        XCTAssertTrue(app.buttons["توی همه‌ی شعرها بگرد"].waitForExistence(timeout: 15))
        app.buttons["توی همه‌ی شعرها بگرد"].tap()
        XCTAssertTrue(app.staticTexts["divanCount"].waitForNonExistence(timeout: 8), "the search opens in the explore tab")
    }

    @MainActor func testEmptyDivanOffline() {
        let app = launch("EmptyDivanOffline")
        XCTAssertTrue(app.staticTexts["divanOffline"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.staticTexts["divanOffline"].label.contains("اینترنت نیست"))
        XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH %@", "divanMissing-")).firstMatch.exists, "a grey placeholder for each couplet that did not come")
        keepScreenshot(app, "EmptyDivanOffline")
    }

    @MainActor func testEmptyProfileGuest() {
        let app = launch("EmptyProfileGuest")
        XCTAssertEqual(app.staticTexts["profileName"].label, "مهمان")
        XCTAssertTrue(app.buttons["signInApple"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["signInGoogle"].exists)
        XCTAssertTrue(app.staticTexts["دیوانت هنوز خالیه"].exists)
        XCTAssertTrue(app.buttons["برو کاوش"].exists)
        keepScreenshot(app, "EmptyProfileGuest")
    }

    @MainActor func testEmptyInviteNoName() {
        let app = launch("EmptyInviteNoName")
        XCTAssertTrue(app.staticTexts["اول یه نام کاربری بساز"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["نام کاربری بساز"].exists)
        XCTAssertFalse(app.staticTexts["inviteLink"].exists, "no link without a name")
        keepScreenshot(app, "EmptyInviteNoName")
        app.buttons["نام کاربری بساز"].tap()
        XCTAssertTrue(app.textFields["username"].waitForExistence(timeout: 10), "the username step opens")
    }
}
