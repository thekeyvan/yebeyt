import XCTest

/// Slice «feat/contacts»: «از مخاطبات» with a fake contacts store (`-beytContacts`) and the fake server: the card on
/// «پیدا کردن دوست», our explanation before the system's question, the people found, the ones who are not here yet, none found,
/// a closed access and iOS 18's limited access, and the other doors in (the empty inbox, onboarding). Each keeps a screenshot.
final class ContactsUITests: XCTestCase {
    @MainActor private func launch(_ scenario: String, _ arguments: [String] = ["-beytRoute", "people-start"]) -> XCUIApplication {
        let app = XCUIApplication()
        // The address is never reached: the fake sign-in is answered on the phone, the contacts matching included.
        app.launchArguments = ["-beytFresh", "1", "-beytToday", "2026-11-23", "-beytAPI", "http://127.0.0.1:9", "-beytSignedIn", "1", "-beytContacts", scenario] + arguments
        app.launch()
        return app
    }

    @MainActor private func keepScreenshot(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func element(_ app: XCUIApplication, _ identifier: String) -> XCUIElement {
        app.descendants(matching: .any)[identifier]
    }

    /// Waits for `element`'s label to become `label`.
    @MainActor private func waitForLabel(_ label: String, of element: XCUIElement, timeout: TimeInterval = 10, file: StaticString = #filePath, line: UInt = #line) {
        let reached = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", label), object: element)
        XCTAssertEqual(XCTWaiter().wait(for: [reached], timeout: timeout), .completed, "label becomes \(label)", file: file, line: line)
    }

    @MainActor private func openContacts(_ app: XCUIApplication) {
        let card = element(app, "peopleContacts")
        XCTAssertTrue(card.waitForExistence(timeout: 10), "the card is on «پیدا کردن دوست»")
        card.tap()
    }

    @MainActor private func allow(_ app: XCUIApplication) {
        XCTAssertTrue(element(app, "contactsAsk").waitForExistence(timeout: 10))
        app.buttons["contactsAllow"].tap()
    }

    @MainActor func testTheCardOnPeopleStartOpensOurExplanationFirst() {
        let app = launch("found")
        XCTAssertTrue(element(app, "peopleContacts").waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "peopleStart").waitForExistence(timeout: 10), "the suggestions are still there")
        XCTAssertTrue(element(app, "peopleInvite").exists, "and the invite link")
        keepScreenshot(app, "PeopleStart")
        element(app, "peopleContacts").tap()
        XCTAssertTrue(element(app, "contactsAsk").waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["ببین کدوم دوستات اینجان"].exists)
        keepScreenshot(app, "ContactsAsk")
        app.buttons["contactsLater"].tap()
        XCTAssertTrue(element(app, "peopleContacts").waitForExistence(timeout: 10), "«فعلاً نه» goes back")
    }

    @MainActor func testPeopleOfTheContactsAreFoundAndTheOthersAreInvited() {
        let app = launch("found")
        openContacts(app)
        allow(app)
        XCTAssertTrue(element(app, "contactsFound").waitForExistence(timeout: 10))
        let heading = element(app, "contactsFound").label  // the number sits between invisible direction marks
        XCTAssertTrue(heading.contains("۳") && heading.contains("نفر از مخاطبات اینجان"), "three people found")
        XCTAssertTrue(element(app, "contact-negar").exists && element(app, "contact-arman").exists && element(app, "contact-pedram").exists)
        XCTAssertTrue(app.buttons["contactFollow-negar"].exists, "a public page: «دنبال کن»")
        XCTAssertTrue(app.buttons["friend-pedram"].exists, "a private page: «دوستی بخواه»")
        XCTAssertTrue(app.staticTexts["@pedram · صفحه‌ی خصوصی"].exists)
        XCTAssertTrue(element(app, "contactsInvitees").exists)
        XCTAssertTrue(app.buttons["invite-omid@icloud.com"].exists && app.buttons["invite-mahan.t@gmail.com"].exists)
        XCTAssertFalse(app.staticTexts["ملیکا"].exists, "a relay address is not listed")
        XCTAssertFalse(element(app, "contactsLimited").exists)
        keepScreenshot(app, "ContactsFound")
    }

    @MainActor func testFollowingOneAndFollowingAll() {
        let app = launch("found")
        openContacts(app)
        allow(app)
        let negar = app.buttons["contactFollow-negar"]
        XCTAssertTrue(negar.waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["contactsFollowAll"].exists, "two public pages to follow")
        negar.tap()
        waitForLabel("دنبالش می‌کنی", of: negar)
        XCTAssertFalse(app.buttons["contactsFollowAll"].exists, "one is left, so there is no «همه»")
        negar.tap()
        waitForLabel("دنبال کن", of: negar)
        app.buttons["contactsFollowAll"].tap()
        waitForLabel("دنبالش می‌کنی", of: negar)
        waitForLabel("دنبالش می‌کنی", of: app.buttons["contactFollow-arman"])
        XCTAssertFalse(app.buttons["contactsFollowAll"].exists, "nobody public is left")
        app.buttons["friend-pedram"].tap()
        waitForLabel("درخواست فرستادی", of: app.buttons["friend-pedram"])
    }

    @MainActor func testNoneFoundShowsTheInviteWay() {
        let app = launch("none")
        openContacts(app)
        allow(app)
        XCTAssertTrue(element(app, "contactsNone").waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["هنوز هیچ‌کدوم از مخاطبات اینجا نیستن"].exists)
        XCTAssertTrue(app.buttons["لینک دعوت رو بفرست"].exists && app.buttons["با نام کاربری بگرد"].exists)
        keepScreenshot(app, "ContactsNone")
        app.buttons["لینک دعوت رو بفرست"].tap()
        XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 10) || app.sheets.firstMatch.waitForExistence(timeout: 10), "the share sheet opens")
    }

    @MainActor func testAClosedAccessShowsItsCardWithTheSettingsButton() {
        let app = launch("denied")
        openContacts(app)
        XCTAssertTrue(element(app, "contactsDenied").waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["دسترسی به مخاطبات بسته‌ست"].exists)
        XCTAssertTrue(app.buttons["تنظیمات"].exists)
        XCTAssertFalse(element(app, "contactsAsk").exists)
        keepScreenshot(app, "ContactsDenied")
    }

    @MainActor func testALimitedAccessSaysSoAndOffersMore() {
        let app = launch("limited")
        openContacts(app)
        allow(app)
        XCTAssertTrue(element(app, "contactsLimited").waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["فقط مخاطب‌هایی که اجازه دادی"].exists)
        XCTAssertTrue(app.buttons["contactsPickMore"].exists)
        XCTAssertTrue(element(app, "contact-negar").exists, "the contacts given are used")
        XCTAssertFalse(element(app, "contact-arman").exists)
        keepScreenshot(app, "ContactsLimited")
    }

    @MainActor func testSearchByUsernameGoesBackToThePeopleScreenBelowIt() {
        let app = launch("none")
        openContacts(app)
        allow(app)
        app.buttons["با نام کاربری بگرد"].tap()
        XCTAssertTrue(element(app, "peopleSearch").waitForExistence(timeout: 10), "the people screen again")
        app.buttons["back"].tap()
        XCTAssertTrue(app.buttons["خونه"].waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "peopleSearch").exists, "there was no second people screen under it")
    }

    @MainActor func testSearchByUsernameFromTheInboxPushesThePeopleScreen() {
        let app = launch("none", ["-beytEmpty", "EmptyInbox"])
        XCTAssertTrue(element(app, "inboxEmpty").waitForExistence(timeout: 10))
        app.buttons["دوستاتو پیدا کن"].tap()
        allow(app)
        app.buttons["با نام کاربری بگرد"].tap()
        XCTAssertTrue(element(app, "peopleSearch").waitForExistence(timeout: 10))
        app.buttons["back"].tap()
        XCTAssertTrue(element(app, "contactsNone").waitForExistence(timeout: 10), "pushed over the contacts, so back returns to them")
    }

    @MainActor func testTheEmptyInboxOpensIt() {
        let app = launch("found", ["-beytEmpty", "EmptyInbox"])
        let empty = element(app, "inboxEmpty")
        XCTAssertTrue(empty.waitForExistence(timeout: 10))
        app.buttons["دوستاتو پیدا کن"].tap()
        XCTAssertTrue(element(app, "contactsAsk").waitForExistence(timeout: 10))
    }

    @MainActor func testOnboardingsFriendsStepOpensItOverTheStep() {
        let app = launch("found", ["-beytOnboarding", "friends"])
        let card = element(app, "onbContacts")
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        card.tap()
        allow(app)
        XCTAssertTrue(element(app, "contactsFound").waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["contactFollow-negar"].exists, "the rows follow without opening a page")
        app.buttons["back"].tap()
        XCTAssertTrue(app.buttons["onbHome"].waitForExistence(timeout: 10), "back to the step")
    }
}
