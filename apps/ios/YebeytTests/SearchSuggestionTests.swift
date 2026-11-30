import Foundation
import Testing
@testable import Yebeyt

/// «شاید منظورت … بود؟»: the closest poet name or book title by edit distance.
@MainActor
struct SearchSuggestionTests {
    private let names = ["حافظ شیرازی", "سعدی شیرازی", "دیوان حافظ", "رباعیات خیام", "سمرقند و بخارا"]

    @Test func theDistanceCountsInsertedRemovedAndChangedLetters() {
        #expect(SearchSuggestion.distance(Array("حافظ"), Array("حافظ")) == 0)
        #expect(SearchSuggestion.distance(Array("حافض"), Array("حافظ")) == 1)
        #expect(SearchSuggestion.distance(Array("حاظ"), Array("حافظ")) == 1)
        #expect(SearchSuggestion.distance(Array(""), Array("حافظ")) == 4)
        #expect(SearchSuggestion.distance(Array("کتاب"), Array("حافظ")) == 4)
    }

    @Test func aSlipOfOneOrTwoLettersFindsTheName() {
        #expect(SearchSuggestion.closest(to: "حافض", in: names) == "حافظ شیرازی")  // a word of the name, one letter off
        #expect(SearchSuggestion.closest(to: "رباعیات خیان", in: names) == "رباعیات خیام")
        #expect(SearchSuggestion.closest(to: "خیان", in: names) == "رباعیات خیام")
        #expect(SearchSuggestion.closest(to: "سمرقندو بخارا", in: names) == "سمرقند و بخارا")  // a space too many or too few is nothing
    }

    @Test func aNameTypedUpToASlipIsFoundByItsStart() {
        #expect(SearchSuggestion.closest(to: "سعدا شیر", in: names) == "سعدی شیرازی")
    }

    @Test func spellingVariantsOfTheLettersCountAsTheSameLetter() {
        #expect(SearchSuggestion.closest(to: "حَافِظ", in: ["دیوان حافظ"]) == "دیوان حافظ")
        #expect(SearchSuggestion.closest(to: "ديوان حافض", in: ["دیوان حافظ"]) == "دیوان حافظ")
    }

    @Test func nothingIsSuggestedWhenNothingIsNear() {
        #expect(SearchSuggestion.closest(to: "شاملو", in: names) == nil)
        #expect(SearchSuggestion.closest(to: "زززز", in: names) == nil)
        #expect(SearchSuggestion.closest(to: "", in: names) == nil)
        #expect(SearchSuggestion.closest(to: "ab", in: names) == nil)  // too short to guess from
        #expect(SearchSuggestion.closest(to: "حافظ", in: []) == nil)
    }

    @Test func aShortQueryAllowsOneEditAndALongerOneTwo() {
        #expect(SearchSuggestion.closest(to: "خیا", in: ["خیام"]) == "خیام")
        #expect(SearchSuggestion.closest(to: "خزف", in: ["خیام"]) == nil)  // two edits on a three-letter word
        #expect(SearchSuggestion.closest(to: "گلستون", in: ["گلستان"]) == "گلستان")
        #expect(SearchSuggestion.closest(to: "گلستوون", in: ["گلستان"]) == "گلستان")  // two edits on a longer one
        #expect(SearchSuggestion.closest(to: "گلسطوون", in: ["گلستان"]) == nil)  // three
    }

    @Test func theClosestOfSeveralWinsAndTheFirstOfEquals() {
        #expect(SearchSuggestion.closest(to: "حافظا", in: ["حافقی", "حافظ"]) == "حافظ")
        #expect(SearchSuggestion.closest(to: "خیامم", in: ["خیام", "خیامی"]) == "خیام")
        #expect(SearchSuggestion.closest(to: "حافس", in: ["حافظ", "حافص"]) == "حافظ")
    }

    @Test func theLibrarySuggestsAPoetOrABook() throws {
        let library = try Library(bundle: Fixtures.appBundle)
        #expect(library.suggestion(for: "حافض") == library.poet(slug: "hafez")?.name)
        #expect(library.suggestion(for: "گلستون") == library.book(path: "/saadi/golestan")?.title)
        #expect(library.suggestion(for: "زززز") == nil)
    }
}
