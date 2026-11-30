import XCTest

/// A poet's books on the poet page: the one book as a card with its sections, or the shelf of covers.
final class PoetBooksUITests: XCTestCase {
    @MainActor private func launch(_ arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-beytFresh", "1"] + arguments
        app.launch()
        return app
    }

    @MainActor private func shot(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    @MainActor func testHafezShowsTheDivanCardWithItsFiveSections() {
        let app = launch(["-beytRoute", "poet:hafez"])
        let card = app.buttons["poetBook"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(card.label.contains("کتابِ"), card.label)
        XCTAssertTrue(card.label.contains("دیوان حافظ"))
        XCTAssertTrue(card.label.contains("باز کن"))
        XCTAssertFalse(card.label.contains("ادامه"), "nothing read yet")
        let tiles = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'poetSection-'"))
        XCTAssertEqual(tiles.count, 5)
        XCTAssertTrue(tiles.firstMatch.label.contains("غزلیات"))
        XCTAssertTrue(tiles.firstMatch.label.contains("۴۹۵"), tiles.firstMatch.label)
        XCTAssertTrue(tiles.firstMatch.label.contains("غزل"))
        shot(app, "poet-hafez")
        tiles.firstMatch.tap()
        XCTAssertTrue(app.buttons["poem-1"].waitForExistence(timeout: 10), "the ghazals open")
    }

    @MainActor func testTheCardOpensTheBook() {
        let app = launch(["-beytRoute", "poet:hafez"])
        XCTAssertTrue(app.buttons["poetBook"].waitForExistence(timeout: 10))
        app.buttons["poetBook"].tap()
        XCTAssertTrue(app.buttons["poetChip"].waitForExistence(timeout: 10), "the book screen")
    }

    @MainActor func testTheCardRemembersWhereReadingWasLeft() {
        let app = launch(["-beytRoute", "poem:/hafez/ghazal/sh3"])
        let subtitle = app.descendants(matching: .any)["readerSubtitle"]
        XCTAssertTrue(subtitle.waitForExistence(timeout: 10))
        subtitle.tap()
        let card = app.buttons["poetBook"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(card.label.contains("ادامه:") && card.label.contains("غزل ۳"), card.label)
    }

    @MainActor func testSaadiShowsASidewaysShelfOfSixBooks() {
        let app = launch(["-beytRoute", "poet:saadi"])
        XCTAssertTrue(app.buttons["poetBooksAll"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@ AND label ENDSWITH %@", "۶", "کتاب")).firstMatch.exists)
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "کتاب‌های")).firstMatch.exists)
        XCTAssertFalse(app.buttons["poetBook"].exists)
        let gulistan = app.buttons["poetBook-1665"]
        XCTAssertTrue(gulistan.exists)
        XCTAssertTrue(gulistan.label.contains("گلستان"))
        XCTAssertTrue(gulistan.label.contains("نثر"))
        shot(app, "poet-saadi")
        app.buttons["poetBook-123"].tap()
        XCTAssertTrue(app.buttons["poetChip"].waitForExistence(timeout: 10), "the book opens")
    }

    @MainActor func testAllOpensTheLibraryWithOnlyThePoetsBooks() {
        let app = launch(["-beytRoute", "poet:saadi"])
        XCTAssertTrue(app.buttons["poetBooksAll"].waitForExistence(timeout: 10))
        app.buttons["poetBooksAll"].tap()
        XCTAssertTrue(app.buttons["book-1665"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["book-120"].exists)
        XCTAssertFalse(app.buttons["book-9"].exists, "Hafez is not Saadi's")
    }
}
