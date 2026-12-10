import Foundation
import Testing
@testable import Yebeyt

struct GameDeckTests {
    @Test func theBundledDeckLoadsWithGoodCouplets() throws {
        let deck = try GameDeck(bundle: Fixtures.appBundle, poetNames: ["hafez": "حافظ"])
        #expect(deck.couplets.count > 1000)
        for couplet in deck.couplets {
            #expect((5...14).contains(couplet.m1.split(whereSeparator: \.isWhitespace).count), "\(couplet.id)")
            #expect((5...14).contains(couplet.m2.split(whereSeparator: \.isWhitespace).count), "\(couplet.id)")
            #expect(couplet.meaning?.isEmpty == false)
            #expect(!couplet.bookTitle.isEmpty && couplet.poem.hasPrefix("/\(couplet.poetSlug)/"))
        }
        #expect(deck.couplets.filter { $0.poetSlug == "hafez" }.allSatisfy { $0.poetName == "حافظ" })
        #expect(deck.couplets.reduce(into: [String: Int]()) { $0[$1.poetSlug, default: 0] += 1 }.values.max()! <= 200)
    }

    @Test func noMeaningKeepsTheAILabelButTheFlagIsDecoded() throws {
        let deck = try GameDeck(bundle: Fixtures.appBundle, poetNames: [:])
        #expect(deck.couplets.allSatisfy { !($0.meaning ?? "").contains("هوش مصنوعی") })
        #expect(deck.couplets.contains { $0.meaningIsAI })
        #expect(deck.couplets.contains { !$0.meaningIsAI })
    }

    @Test func aBundleWithoutTheDeckThrows() {
        #expect(throws: PoetryError.self) { try GameDeck(bundle: Bundle(for: NSObject.self), poetNames: [:]) }
    }

    @Test func theSourceLineAndShareText() {
        let couplet = GameFixtures.couplet(1)
        #expect(couplet.source == "سعدی · گلستان")
        #expect(couplet.share == "بنی آدم اعضای یکدیگرند\nکه در آفرینش ز یک گوهرند\n— سعدی · گلستان\nyebeyt.com")
    }
}

struct DailyPuzzleTests {
    private let deck = try! GameDeck(bundle: Fixtures.appBundle, poetNames: [:])

    @Test func theSameDayGivesTheSamePuzzleAndOtherDaysUsuallyDiffer() throws {
        let day = try #require(TehranDay(key: "2026-11-23"))
        let first = try #require(DailyPuzzle.pick(day: day, from: deck))
        #expect(DailyPuzzle.pick(day: day, from: deck) == first)
        let week = (0..<7).compactMap { DailyPuzzle.pick(day: TehranDay(number: day.number + $0), from: deck)?.couplet.id }
        #expect(Set(week).count == 7)
    }

    @Test func theWordHas3To6LettersIsNotAStopWordAndIsInTheCouplet() {
        for number in 20_000..<20_200 {
            let puzzle = DailyPuzzle.pick(day: TehranDay(number: number), from: deck)!
            #expect(DailyPuzzle.letterRange.contains(puzzle.letters.count))
            #expect(!DailyPuzzle.stopWords.contains(String(puzzle.letters)))
            #expect(puzzle.hemistich.contains(puzzle.word))
            let shown = DailyPuzzle.shownWords(of: puzzle.couplet)
            let free = DailyPuzzle.candidates(in: puzzle.couplet.m2).filter { word in shown.filter { $0 == word.letters }.count == 1 }
            #expect(puzzle.inSecondHemistich == !free.isEmpty, "a fitting word in the second hemistich is preferred")
        }
    }

    @Test func isThePuzzleTheWebAppsGiveForTheSameDay() throws {
        // The cases of apps/webapp/test/games-daily.test.ts, on the same games.json. From 20797 on, the first draw
        // is also elsewhere in the couplet, so another word is hidden.
        let web: [(Int, String, Int, String, Int, String)] = [
            (20_000, "/ferdousi/shahname/fereydoon/sh10", 3, "پیش", 4, "ژفشپتجبظطزکی"),
            (20_797, "/ferdousi/shahname/qmars/sh2", 2, "پدر", 4, "غخذپدکبژسرچؤ"),
            (20_806, "/saadi/divan/ghazals/sh103", 0, "غلام", 3, "کپغاهظآزملحئ"),
            (20_850, "/hafez/ghazal/sh103", 0, "روز", 0, "حصشزرژپؤوکدق"),
            (21_169, "/hatef/divan-hatef/ghazal-hatef/sh77", 2, "خوش", 3, "طخؤغفاشلروچآ"),
        ]
        for (number, poem, index, word, wordIndex, keys) in web {
            let puzzle = try #require(DailyPuzzle.pick(day: TehranDay(number: number), from: deck))
            #expect(puzzle.couplet.poem == poem && puzzle.couplet.index == index, "day \(number)")
            #expect(puzzle.word == word && puzzle.wordIndex == wordIndex, "day \(number)")
            #expect(String(puzzle.keys) == keys, "day \(number)")
        }
    }

    /// The words picked for 100 days from a deck of this one couplet.
    private func pickedWords(m1: String, m2: String) -> Set<String?> {
        let one = GameDeck(couplets: [GameFixtures.couplet(1, m1: m1, m2: m2)])
        return Set((0..<100).map { DailyPuzzle.pick(day: TehranDay(number: $0), from: one)?.word })
    }

    @Test func aWordThatIsAlsoElsewhereInTheCoupletIsNeverHidden() {
        #expect(pickedWords(m1: "که از در تا به او", m2: "بیا بیا که غلام توام بیا ای دوست") == ["غلام", "توام", "دوست"])
        #expect(pickedWords(m1: "یار آمد از در", m2: "یار رفت و باز عشق آمد") == ["رفت", "باز", "عشق"])
        // Through diacritics, punctuation and a half-space.
        #expect(pickedWords(m1: "خانه‌ی سروِ کجاست", m2: "آن خانه، آن سرو بلند") == ["بلند"])
    }

    @Test func aRepeatedSecondHemistichGivesWayToTheFirstThenToAnotherCouplet() throws {
        let first = GameFixtures.couplet(1, m1: "کنار آب رکن آباد و", m2: "بیا بیا که تا به او")
        let puzzle = try #require(DailyPuzzle.pick(day: TehranDay(number: 5), from: GameDeck(couplets: [first])))
        #expect(!puzzle.inSecondHemistich)
        let repeated = GameFixtures.couplet(1, m1: "بیا بیا که تا به او", m2: "بیا که از در تا")
        #expect(DailyPuzzle.pick(day: TehranDay(number: 5), from: GameDeck(couplets: [repeated])) == nil)
        let other = GameFixtures.couplet(2)
        for number in 0..<20 {
            #expect(DailyPuzzle.pick(day: TehranDay(number: number), from: GameDeck(couplets: [repeated, other]))?.couplet == other)
        }
    }

    @Test func noDayOfTheBundledDeckHidesAWordTheCoupletShows() {
        for number in 20_000..<22_000 {
            let puzzle = DailyPuzzle.pick(day: TehranDay(number: number), from: deck)!
            #expect(DailyPuzzle.shownWords(of: puzzle.couplet).filter { $0 == puzzle.letters }.count == 1, "day \(number)")
        }
    }

    @Test func theWordIsOneOfTheWordsOfItsHemistichAtItsIndex() throws {
        let couplet = GameFixtures.couplet(1, m2: "کنار آب رکن آباد و گلگشت مصلا را")
        let puzzle = try #require(DailyPuzzle.pick(day: TehranDay(number: 5), from: GameDeck(couplets: [couplet])))
        let words = couplet.m2.split(whereSeparator: \.isWhitespace).map(String.init)
        #expect(words[puzzle.wordIndex] == puzzle.word)
        #expect(puzzle.couplet == couplet)
    }

    @Test func theFirstHemistichIsUsedOnlyWhenTheSecondHasNoFittingWord() throws {
        let couplet = GameFixtures.couplet(1, m1: "کنار آب رکن آباد و", m2: "که از در تا به او")
        let puzzle = try #require(DailyPuzzle.pick(day: TehranDay(number: 5), from: GameDeck(couplets: [couplet])))
        #expect(!puzzle.inSecondHemistich)
        #expect(couplet.m1.contains(puzzle.word))
    }

    @Test func aDeckWithNoFittingWordGivesNoPuzzle() {
        let couplet = GameFixtures.couplet(1, m1: "که از در تا به او", m2: "این آن هم هر که")
        #expect(DailyPuzzle.pick(day: TehranDay(number: 5), from: GameDeck(couplets: [couplet])) == nil)
        #expect(DailyPuzzle.pick(day: TehranDay(number: 5), from: GameDeck(couplets: [])) == nil)
    }

    @Test func stopWordsAreTestedAsLetters() {
        #expect(DailyPuzzle.candidates(in: "که این اگر همه").isEmpty)
        #expect(DailyPuzzle.candidates(in: "آن اینَک عشق").map(\.word) == ["اینَک", "عشق"])
        #expect(DailyPuzzle.candidates(in: "بسیار دل می‌رود").map(\.word) == ["بسیار"])  // 5 letters; «دل» too short; half-space words skipped
        #expect(DailyPuzzle.candidates(in: "عاشقانه").isEmpty)  // 7 letters
    }

    @Test func theKeyboardHasTheWordsLettersAndDistractorsAndIsTheSameForTheDay() throws {
        for number in 20_000..<20_100 {
            let puzzle = DailyPuzzle.pick(day: TehranDay(number: number), from: deck)!
            #expect(puzzle.keys.count == DailyPuzzle.keyCount)
            #expect(Set(puzzle.keys).count == puzzle.keys.count)
            #expect(Set(puzzle.letters).isSubset(of: Set(puzzle.keys)))
            #expect(Set(puzzle.keys).isSubset(of: Set(PersianLetters.alphabet)))
        }
        let a = DailyPuzzle.pick(day: TehranDay(number: 20_001), from: deck)
        #expect(a?.keys == DailyPuzzle.pick(day: TehranDay(number: 20_001), from: deck)?.keys)
    }
}

struct PersianLettersTests {
    @Test func diacriticsAndArabicFormsFold() {
        #expect(PersianLetters.letters(of: "عِشْقٌ") == Array("عشق"))
        #expect(PersianLetters.letters(of: "كتاب") == Array("کتاب"))
        #expect(PersianLetters.letters(of: "يار") == Array("یار"))
        #expect(PersianLetters.letters(of: "مُصَلّا") == Array("مصلا"))
    }

    @Test func aleefWithMaddaStaysItsOwnLetter() {
        #expect(PersianLetters.letters(of: "آب") == Array("آب"))
        #expect(PersianLetters.letters(of: "آب") != PersianLetters.letters(of: "اب"))
    }

    @Test func punctuationAroundTheWordIsIgnoredButInsideItRefuses() {
        #expect(PersianLetters.letters(of: "«عشق»،") == Array("عشق"))
        #expect(PersianLetters.letters(of: "می\u{200C}رود") == nil)
        #expect(PersianLetters.letters(of: "عشق۲") == nil)
        #expect(PersianLetters.letters(of: "—") == nil)
    }

    @Test func theShuffleIsFixedForASeed() {
        var a = SeededGenerator(seed: 7), b = SeededGenerator(seed: 7)
        #expect(a.shuffled(Array(0..<20)) == b.shuffled(Array(0..<20)))
        var c = SeededGenerator(seed: 7)
        #expect(c.shuffled(Array(0..<20)).sorted() == Array(0..<20))
    }
}
