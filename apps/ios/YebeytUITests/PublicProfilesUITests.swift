import XCTest

/// Slice «feat/public-profiles»: the page choice in onboarding, a public and a private person page, حریم خصوصی, «پیدا کردن دوست» with its
/// suggestions, the home feed's people to follow, and the one-time card on the من tab. Each keeps a screenshot.
final class PublicProfilesUITests: XCTestCase {
    @MainActor private func launch(_ arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        // The address is never reached: the fake sign-in is answered on the phone, follows included.
        app.launchArguments = ["-beytFresh", "1", "-beytToday", "2026-11-23", "-beytAPI", "http://127.0.0.1:9", "-beytSignedIn", "1"] + arguments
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

    // MARK: Onboarding

    @MainActor func testTheVisibilityStepPreselectsPublicHasNoSkipAndSendsTheChoice() {
        let app = launch(["-beytOnboarding", "visibility"])
        let publicCard = app.buttons["onbVisibility-public"]
        let privateCard = app.buttons["onbVisibility-private"]
        XCTAssertTrue(publicCard.waitForExistence(timeout: 10))
        XCTAssertTrue(publicCard.isSelected && !privateCard.isSelected, "عمومی is chosen already")
        XCTAssertTrue(publicCard.label.contains("پیشنهاد ما"))
        XCTAssertFalse(app.buttons["onbSkip"].exists, "there is no «رد شو»")
        keepScreenshot(app, "OnbVisibility")
        privateCard.tap()
        XCTAssertTrue(privateCard.isSelected && !publicCard.isSelected)
        app.buttons["onbNext"].tap()
        XCTAssertTrue(app.buttons["onbHome"].waitForExistence(timeout: 10), "the friends step follows")
    }

    @MainActor func testChoosingPublicInOnboardingShowsLikesAndDailyToEveryoneAndKeepsTheDivan() {
        let app = launch(["-beytOnboarding", "visibility"])
        XCTAssertTrue(app.buttons["onbNext"].waitForExistence(timeout: 10))
        app.buttons["onbNext"].tap()
        XCTAssertTrue(app.buttons["onbHome"].waitForExistence(timeout: 10))
        app.buttons["onbHome"].tap()
        app.buttons["من"].tap()
        app.buttons["settings"].tap()
        let privacy = element(app, "settingsPrivacy")
        XCTAssertTrue(privacy.waitForExistence(timeout: 10))
        privacy.tap()
        XCTAssertTrue(app.buttons["privacy-reactions-0"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["privacy-reactions-0"].isSelected, "likes: همه")
        XCTAssertTrue(app.buttons["privacy-daily-0"].isSelected, "daily: همه")
        XCTAssertTrue(app.buttons["privacy-kept-1"].isSelected, "the divan stays دوستام")
    }

    // MARK: A person's page

    @MainActor func testAPublicPageHasFollowTabsAndTheBadgesTheServerSent() {
        let app = launch(["-beytRoute", "person:negar"])
        let follow = app.buttons["personFollow"]
        XCTAssertTrue(follow.waitForExistence(timeout: 10))
        XCTAssertEqual(follow.label, "دنبال کن")
        XCTAssertEqual(app.buttons["person-send"].label, "دوستی بخواه")
        XCTAssertTrue(element(app, "personLeague").exists)
        XCTAssertFalse(element(app, "personLock").exists)
        XCTAssertTrue(element(app, "activityItem").firstMatch.waitForExistence(timeout: 10), "the likes and reposts they show")
        XCTAssertTrue(element(app, "personPoets").waitForExistence(timeout: 10), "the favourite poets come from what they liked")
        keepScreenshot(app, "PersonPublic")

        follow.tap()
        waitForLabel("دنبالش می‌کنی", of: follow)
        follow.tap()
        waitForLabel("دنبال کن", of: follow)

        app.buttons["personTab-1"].tap()
        XCTAssertTrue(element(app, "activityItem").firstMatch.waitForExistence(timeout: 10), "the solved days")
        app.buttons["personTab-2"].tap()
        XCTAssertTrue(element(app, "personBadges").waitForExistence(timeout: 10))
    }

    @MainActor func testAPrivatePageShowsOnlyTheLockAndTheFriendRequest() {
        let app = launch(["-beytRoute", "person:pedram"])
        XCTAssertTrue(element(app, "personLock").waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "personPrivateChip").exists)
        XCTAssertEqual(app.buttons["person-send"].label, "دوستی بخواه")
        XCTAssertFalse(app.buttons["personFollow"].exists, "nobody can follow a private page")
        XCTAssertFalse(app.buttons["personTab-0"].exists)
        XCTAssertFalse(element(app, "activityItem").exists)
        keepScreenshot(app, "PersonPrivate")
    }

    // MARK: حریم خصوصی

    @MainActor func testPrivacyHasThePageChoiceAndTheThreeWayRows() {
        let app = launch(["-beytRoute", "privacy", "-beytVisibility", "public"])
        let publicChoice = app.buttons["privacy-visibility-0"]
        XCTAssertTrue(publicChoice.waitForExistence(timeout: 10))
        XCTAssertTrue(publicChoice.isSelected)
        XCTAssertTrue(element(app, "privacy-visibility-note").exists)
        for row in ["reactions", "daily", "kept"] {
            XCTAssertTrue(app.buttons["privacy-\(row)-0"].exists && app.buttons["privacy-\(row)-2"].exists, row)
            XCTAssertTrue(app.buttons["privacy-\(row)-1"].isSelected, "\(row) starts with دوستام")
        }
        keepScreenshot(app, "PrivacyVisibility")
        app.buttons["privacy-visibility-1"].tap()
        let privateChoice = app.buttons["privacy-visibility-1"]
        let chosen = XCTNSPredicateExpectation(predicate: NSPredicate(format: "isSelected == true"), object: privateChoice)
        XCTAssertEqual(XCTWaiter().wait(for: [chosen], timeout: 10), .completed)
        app.buttons["privacy-reactions-0"].tap()
        XCTAssertTrue(app.buttons["privacy-reactions-0"].isSelected, "همه can be chosen")
        XCTAssertTrue(app.switches["privacy-email"].exists || element(app, "privacy-email").exists)
    }

    // MARK: Finding people

    @MainActor func testPeopleStartSuggestsPeopleToFollowAndTheInviteLink() {
        let app = launch(["-beytRoute", "people-start"])
        XCTAssertTrue(element(app, "peopleStart").waitForExistence(timeout: 10))
        let follow = app.buttons["suggestionFollow-negar"]
        XCTAssertTrue(follow.waitForExistence(timeout: 10))
        XCTAssertEqual(follow.label, "دنبال کن")
        XCTAssertTrue(app.buttons["peopleInvite"].exists)
        keepScreenshot(app, "PeopleStart")
        follow.tap()
        waitForLabel("دنبالش می‌کنی", of: follow)
        app.textFields.firstMatch.tap()
        app.textFields.firstMatch.typeText("ra")
        XCTAssertTrue(app.buttons["friend-raha"].waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "peopleStart").exists && app.buttons["suggestionFollow-negar"].exists, "the start goes away once something is typed")
    }

    // MARK: Home

    @MainActor func testTheFeedOffersPeopleToFollowWhileItHasNothingOfTheirOwn() {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytToday", "2026-11-23", "-beytEmpty", "EmptyHomeFriends"]
        app.launch()
        XCTAssertTrue(element(app, "feedFollowsNobody").waitForExistence(timeout: 15))
        XCTAssertTrue(app.staticTexts["تازه‌ها"].exists)
        let follow = app.buttons["suggestionFollow-negar"]
        XCTAssertTrue(follow.waitForExistence(timeout: 10))
        let tag = element(app, "feedSuggestedTag")
        for _ in 0..<4 where !tag.exists { app.swipeUp() }  // the requests card above pushes the feed down
        XCTAssertTrue(tag.waitForExistence(timeout: 10), "an item of someone not followed is tagged")
        keepScreenshot(app, "FeedSuggestions")
        follow.tap()
        waitForLabel("دنبالش می‌کنی", of: follow)
    }

    @MainActor func testAGuestsHomeAsksForAnAccountInPlaceOfTheFeed() {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1", "-beytAPI", "http://127.0.0.1:9", "-beytTab", "home"]
        app.launch()
        let card = element(app, "feedGuest")
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["تازه‌ها"].exists)
        app.buttons["ورود یا ساخت حساب"].tap()
        XCTAssertTrue(app.buttons["gateLater"].waitForExistence(timeout: 10))
    }

    // MARK: The one-time card

    @MainActor func testAPrivateAccountThatWasNeverAskedSeesTheCardOnceAndItOpensPrivacy() {
        let app = launch(["-beytTab", "me", "-beytVisibility", "private"])
        let card = element(app, "visibilityCard")
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        keepScreenshot(app, "VisibilityCard")
        app.buttons["visibilityCardOpen"].tap()
        XCTAssertTrue(app.buttons["privacy-visibility-0"].waitForExistence(timeout: 10), "it opens حریم خصوصی")
        app.buttons["back"].tap()
        XCTAssertTrue(app.buttons["inviteFriends"].waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "visibilityCard").exists, "it shows once")
    }

    @MainActor func testTheCardCanBeClosedAndANewPublicAccountNeverSeesIt() {
        let closed = launch(["-beytTab", "me", "-beytVisibility", "private"])
        XCTAssertTrue(closed.buttons["visibilityCardClose"].waitForExistence(timeout: 10))
        closed.buttons["visibilityCardClose"].tap()
        let gone = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: element(closed, "visibilityCard"))
        XCTAssertEqual(XCTWaiter().wait(for: [gone], timeout: 10), .completed)
        closed.terminate()

        let open = launch(["-beytTab", "me", "-beytVisibility", "public"])
        XCTAssertTrue(open.buttons["inviteFriends"].waitForExistence(timeout: 10))
        XCTAssertFalse(element(open, "visibilityCard").exists)
    }
}
