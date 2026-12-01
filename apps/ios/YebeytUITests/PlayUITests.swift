import XCTest

/// Games with friends, with the phone answering for the server (`PlayStub`) and the fake live socket playing the other player.
final class PlayUITests: XCTestCase {
    @MainActor private func launch(_ arguments: [String], signedIn: Bool = true) -> XCUIApplication {
        let app = XCUIApplication()
        // The address is never reached: the fake sign-in and the server are answered on the phone.
        app.launchArguments = ["-beytFresh", "1", "-beytAPI", "http://127.0.0.1:9"] + (signedIn ? ["-beytSignedIn", "1"] : []) + arguments
        app.launch()
        return app
    }

    private func element(_ app: XCUIApplication, _ identifier: String) -> XCUIElement {
        app.descendants(matching: .any)[identifier]
    }

    private func first(_ app: XCUIApplication, prefix: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH %@", prefix)).firstMatch
    }

    // MARK: Lobby

    @MainActor func testTheLobbyMakesAMoshGameWithAFriendAndPlayMoshShows() {
        let app = launch(["-beytRoute", "lobby"])
        XCTAssertTrue(element(app, "lobby").waitForExistence(timeout: 10))
        let sara = element(app, "lobbyPerson-sara.ghazal")
        XCTAssertTrue(sara.waitForExistence(timeout: 10))
        sara.tap()
        XCTAssertTrue(sara.isSelected)
        app.buttons["lobbyCreate"].tap()
        XCTAssertTrue(element(app, "mosh").waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "moshWaiting").waitForExistence(timeout: 10))  // the friend has not come yet
    }

    @MainActor func testTheTurnTimeIsOnlyForMoshAndJigsawStartsARound() {
        let app = launch(["-beytRoute", "lobby"])
        XCTAssertTrue(app.buttons["lobbyTurn-0"].waitForExistence(timeout: 10))
        app.buttons["lobbyGame-duel"].tap()
        XCTAssertFalse(app.buttons["lobbyTurn-0"].exists)
        app.buttons["lobbyGame-jigsaw"].tap()
        XCTAssertFalse(element(app, "lobbyLink").exists)  // the link of a challenge comes after the round
        app.buttons["lobbyCreate"].tap()
        XCTAssertTrue(element(app, "progress").waitForExistence(timeout: 10))  // the jigsaw round
    }

    @MainActor func testTheDemoFriendIsNotOfferedInTheLobbyRowNorItsPicker() {
        let app = launch(["-beytRoute", "lobby"])
        XCTAssertTrue(element(app, "lobbyPerson-sara.ghazal").waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "lobbyPerson-yebeyt").exists)  // the first friend of the fake server, but it can't play
        app.buttons["lobbyMore"].tap()
        let field = app.textFields["peopleSearch"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        field.tap()
        field.typeText("ye")
        XCTAssertTrue(element(app, "newChat-sara.ghazal").waitForExistence(timeout: 10))  // the fake search answers the same list for any text
        XCTAssertFalse(element(app, "newChat-yebeyt").exists)
    }

    @MainActor func testTheChatWithTheDemoFriendHasNoGameChips() {
        let app = launch(["-beytRoute", "chat:yebeyt"])
        XCTAssertTrue(app.buttons["quickCouplet"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["quickDaily"].exists)
        XCTAssertFalse(app.buttons["quickMosh"].exists)
        XCTAssertFalse(app.buttons["quickDuel"].exists)
    }

    @MainActor func testTheQuickActionsOfAChatOpenTheLobbyWithThatFriend() {
        let app = launch(["-beytRoute", "chat:sara.ghazal"])
        let quick = app.buttons["quickMosh"]
        XCTAssertTrue(quick.waitForExistence(timeout: 10))
        XCTAssertTrue(quick.isEnabled && app.buttons["quickDuel"].isEnabled && app.buttons["quickDaily"].isEnabled)
        quick.tap()
        XCTAssertTrue(element(app, "lobby").waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "lobbyPerson-sara.ghazal").waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "lobbyPerson-sara.ghazal").isSelected)
    }

    @MainActor func testTheGamesTabHasTheMoshCardAndTheNewGameButton() {
        let app = launch(["-beytTab", "games"])
        XCTAssertTrue(element(app, "moshCard").waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "moshActive").waitForExistence(timeout: 10))  // Sara answered: my turn
        element(app, "moshActive").tap()
        XCTAssertTrue(element(app, "mosh").waitForExistence(timeout: 10))
        app.buttons["gameClose"].tap()
        app.buttons["newFriendGame"].tap()
        XCTAssertTrue(element(app, "lobby").waitForExistence(timeout: 10))
    }

    @MainActor func testTheCatalogsMoshCardOpensTheLobbyWithMoshPicked() {
        let app = launch(["-beytRoute", "games-catalog"])
        let card = app.buttons["catalog-mosh"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        card.tap()
        XCTAssertTrue(element(app, "lobby").waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["lobbyGame-mosh"].isSelected)
        XCTAssertFalse(app.buttons["lobbyGame-duel"].isSelected)
    }

    @MainActor func testAGuestTappingTheCatalogsDuelCardSeesTheGate() {
        let app = launch(["-beytRoute", "games-catalog"], signedIn: false)
        let card = app.buttons["catalog-duel"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        card.tap()
        XCTAssertTrue(app.staticTexts["gateTitle"].waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "lobby").exists)
    }

    // MARK: PlayMosh

    @MainActor func testPickingASuggestionPlaysItAndTheAnswerArrivesLive() {
        let app = launch(["-beytRoute", "mosh"])
        XCTAssertTrue(element(app, "moshLetter").waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "moshLetter").label.contains("د"))
        XCTAssertTrue(element(app, "moshMove-2").exists)
        let suggestion = first(app, prefix: "moshSuggestion-")
        XCTAssertTrue(suggestion.waitForExistence(timeout: 20))  // the books are read the first time
        suggestion.tap()
        XCTAssertTrue(element(app, "moshMove-3").waitForExistence(timeout: 10))  // mine
        XCTAssertTrue(element(app, "moshMove-4").waitForExistence(timeout: 10))  // her answer, over the socket
        XCTAssertTrue(element(app, "moshLetter").waitForExistence(timeout: 10))  // my turn again
    }

    @MainActor func testTypedTextThatIsInNoBookIsNotSent() {
        let app = launch(["-beytRoute", "mosh"])
        let field = app.textFields["moshField"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        field.tap()
        let typed = "دلم میخواد یه بیت بگم"
        field.typeText(typed + "\n")
        // The toast is gone after 2.5 s, which a slow run can pass inside typeText: check what lasts. A sent couplet would
        // clear the field and add a move.
        XCTAssertFalse(element(app, "moshMove-3").waitForExistence(timeout: 3))
        XCTAssertEqual(field.value as? String, typed)
    }

    @MainActor func testGivingUpAsksOnceAndEndsTheGame() {
        let app = launch(["-beytRoute", "mosh"])
        let resign = app.buttons["moshResign"]
        XCTAssertTrue(resign.waitForExistence(timeout: 10))
        resign.tap()
        XCTAssertTrue(app.buttons["resignConfirm"].waitForExistence(timeout: 10))
        app.buttons["resignConfirm"].tap()  // the question asked once
        XCTAssertTrue(element(app, "moshOutcome").waitForExistence(timeout: 10))
        XCTAssertEqual(element(app, "moshOutcome").label, "سارا برد")
    }

    @MainActor func testTheChatsMoshCardShowsTheStateAndOpensTheGame() {
        let app = launch(["-beytRoute", "chat:sara.ghazal"])
        XCTAssertTrue(element(app, "gameCard-g1").waitForExistence(timeout: 10))
        let go = element(app, "gameGo-g1")
        XCTAssertTrue(go.waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["نوبت توئه، با حرف «د»"].waitForExistence(timeout: 10))
        go.tap()
        XCTAssertTrue(element(app, "moshLetter").waitForExistence(timeout: 10))
    }

    // MARK: PlayDuel

    @MainActor func testTheDuelPlaysThroughFakeLiveEventsToItsEnd() {
        let app = launch(["-beytRoute", "duel"])
        let first = element(app, "duelOption-0")
        XCTAssertTrue(first.waitForExistence(timeout: 15))  // round four: the question came over the socket
        XCTAssertTrue(element(app, "duelAnswered").exists)  // Sara is out of it
        XCTAssertTrue(element(app, "duelKind").label.contains("مصراع دوم"))
        first.tap()
        XCTAssertTrue(element(app, "duelFooter").waitForExistence(timeout: 10))
        // Round five asks who said it: four poets.
        let poet = element(app, "duelOption-2")
        XCTAssertTrue(poet.waitForExistence(timeout: 15))
        XCTAssertTrue(element(app, "duelKind").label.contains("حدس شاعر"))
        poet.tap()
        XCTAssertTrue(element(app, "roundEndTitle").waitForExistence(timeout: 15))
        XCTAssertEqual(element(app, "roundEndTitle").label, "بردی!")
    }

    // MARK: Challenges

    /// A tap on the link at the end of a bubble's text. The bubble is one element for VoiceOver, with the time under the text and its
    /// padding around it, and the text lines up at the start (the right, here): the link is the last line, a fixed distance from the
    /// element's bottom and right edges, however wide the row or the bubble is.
    @MainActor private func tapTheLink(in bubble: XCUIElement, of app: XCUIApplication) {
        let frame = bubble.frame
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: frame.maxX - 70, dy: frame.maxY - 40)).tap()
    }

    @MainActor func testTappingAChallengeLinkInAChatOpensTheBoard() {
        let app = launch(["-beytRoute", "chat:mahsa.m"])
        let bubble = element(app, "bubble-h1")
        XCTAssertTrue(bubble.waitForExistence(timeout: 10))
        tapTheLink(in: bubble, of: app)
        XCTAssertTrue(element(app, "challengeAccept").waitForExistence(timeout: 10))
    }

    @MainActor func testTappingAGameLinkInAChatJoinsTheGame() {
        let app = launch(["-beytRoute", "chat:sara.ghazal"])
        let composer = app.textFields["composer"]
        XCTAssertTrue(composer.waitForExistence(timeout: 10))
        composer.tap()
        composer.typeText("yebeyt.com/g/7KQ3")
        app.buttons["sendMessage"].tap()
        let sent = first(app, prefix: "bubble-sent-")
        XCTAssertTrue(sent.waitForExistence(timeout: 10))
        tapTheLink(in: sent, of: app)
        XCTAssertTrue(element(app, "mosh").waitForExistence(timeout: 10))
        XCTAssertTrue(element(app, "moshLetter").waitForExistence(timeout: 10))  // the game with Sara, where it is my turn
    }

    // MARK: Inviting

    @MainActor func testMakingAGameWithNobodyPickedAsksWhoFirst() {
        let app = launch(["-beytRoute", "lobby"])
        XCTAssertTrue(element(app, "lobbyPerson-sara.ghazal").waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "lobbyPerson-sara.ghazal").isSelected)
        app.buttons["lobbyCreate"].tap()
        let field = app.textFields["peopleSearch"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))  // the friends first
        XCTAssertFalse(element(app, "mosh").exists)  // no game was made for nobody
        field.tap()
        field.typeText("sa")
        let sara = element(app, "newChat-sara.ghazal")
        XCTAssertTrue(sara.waitForExistence(timeout: 10))
        sara.tap()
        XCTAssertTrue(element(app, "moshWaiting").waitForExistence(timeout: 10))
    }

    @MainActor func testTheWaitingScreenInvitesMorePeopleAndHasTheLinkToShare() {
        let app = launch(["-beytRoute", "lobby"])
        let sara = element(app, "lobbyPerson-sara.ghazal")
        XCTAssertTrue(sara.waitForExistence(timeout: 10))
        sara.tap()
        app.buttons["lobbyCreate"].tap()
        XCTAssertTrue(element(app, "gameInvite").waitForExistence(timeout: 10))
        XCTAssertFalse(element(app, "invitePerson-sara.ghazal").exists)  // she was invited in the lobby
        XCTAssertFalse(element(app, "invitePerson-yebeyt").exists)  // the demo friend can't play
        XCTAssertTrue(app.buttons["copyLink"].exists)  // the link is made already
        let kian = app.buttons["invite-kian_k"]
        XCTAssertTrue(kian.waitForExistence(timeout: 10))
        kian.tap()
        let done = NSPredicate(format: "label == %@", "دعوت شد")
        XCTAssertEqual(XCTWaiter().wait(for: [XCTNSPredicateExpectation(predicate: done, object: kian)], timeout: 10), .completed)
        XCTAssertFalse(kian.isEnabled)
    }

    @MainActor func testAGameLinkJoinsTheGameAndOpensIt() {
        let app = launch(["-beytRoute", "game:7KQ3"])
        XCTAssertTrue(element(app, "mosh").waitForExistence(timeout: 15))
        XCTAssertTrue(element(app, "moshLetter").waitForExistence(timeout: 10))  // g1: Sara played, my turn
    }

    @MainActor func testTheLinkOfADuelOpensTheDuel() {
        let app = launch(["-beytRoute", "game:D4EL"])
        XCTAssertTrue(element(app, "duel").waitForExistence(timeout: 15))
    }

    @MainActor func testTheLinkOfAGameThatIsOverSaysSo() {
        let app = launch(["-beytRoute", "game:D0NE"])
        XCTAssertTrue(app.staticTexts["یکی دیگه زودتر اومده"].waitForExistence(timeout: 15))
    }

    @MainActor func testTheLinkOfNoGameSaysSo() {
        let app = launch(["-beytRoute", "game:ZZZZ"])
        XCTAssertTrue(app.staticTexts["این بازی پیدا نشد یا تموم شده"].waitForExistence(timeout: 15))
    }

    @MainActor func testTheEndOfARoundOffersAChallengeToASignedInPlayer() {
        let app = launch(["-beytRoute", "challenge-send"])
        XCTAssertTrue(element(app, "challengeSend").waitForExistence(timeout: 15))
        let link = element(app, "challengeLink")
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        let made = NSPredicate(format: "label CONTAINS %@", "yebeyt.com/c/7KQ2")
        XCTAssertEqual(XCTWaiter().wait(for: [XCTNSPredicateExpectation(predicate: made, object: link)], timeout: 10), .completed)
        XCTAssertTrue(app.buttons["copyLink"].exists && app.buttons["story"].exists)
        XCTAssertTrue(app.buttons["challengePick"].exists)
    }

    @MainActor func testTheChallengeCardOffersNeitherInTheRowNorInThePickerTheDemoFriend() {
        let app = launch(["-beytRoute", "challenge-send"])
        let friends = element(app, "challengeFriends")
        XCTAssertTrue(friends.waitForExistence(timeout: 15))
        let loaded = NSPredicate(format: "label CONTAINS %@", "سارا")  // the first friend of the fake server is «یه بیت», which can't play
        XCTAssertEqual(XCTWaiter().wait(for: [XCTNSPredicateExpectation(predicate: loaded, object: friends)], timeout: 10), .completed)
        XCTAssertFalse(friends.label.contains("یه بیت"))
        app.buttons["challengePick"].tap()
        let field = app.textFields["peopleSearch"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        field.tap()
        field.typeText("ye")
        XCTAssertTrue(element(app, "newChat-sara.ghazal").waitForExistence(timeout: 10))  // the fake search answers the same list for any text
        XCTAssertFalse(element(app, "newChat-yebeyt").exists)
    }

    @MainActor func testAGuestAnswersAChallengeAndLeavesAName() {
        let app = launch(["-beytPlayStub", "1", "-beytRoute", "challenge:7KQ2", "-beytPlay", "10"], signedIn: false)
        XCTAssertTrue(element(app, "challengeAccept").waitForExistence(timeout: 10))
        XCTAssertEqual(element(app, "challengeTitle").label, "نیلوفر منتظرته")
        XCTAssertTrue(app.staticTexts["حساب نمی‌خواد"].exists)
        app.buttons["challengeStart"].tap()
        let name = app.textFields["challengeName"]
        XCTAssertTrue(name.waitForExistence(timeout: 15))  // the round is played out: a name is asked
        name.tap()
        name.typeText("کیان")
        app.buttons["challengeSendName"].tap()
        XCTAssertTrue(app.staticTexts["مساوی"].waitForExistence(timeout: 10))  // 8 of 10 against 8 of 10
        XCTAssertTrue(app.staticTexts["تو ۸ · نیلوفر ۸"].exists)
    }
}
