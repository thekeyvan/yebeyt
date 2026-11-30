import Foundation
import Testing
@testable import Yebeyt

struct FalHoldTests {
    private let start = Date(timeIntervalSince1970: 1000)

    @Test func theRingFillsOverTwoSecondsAndCompletesOnce() {
        var hold = FalHold()
        hold.press(at: start)
        let early = hold.advance(to: start + 1)
        #expect(!early)
        #expect(abs(hold.progress - 0.5) < 0.001)
        let completed = hold.advance(to: start + 2)
        #expect(completed)
        #expect(hold.progress == 1 && hold.isDone)
        let again = hold.advance(to: start + 3)  // told once
        #expect(!again)
        let released = hold.release(at: start + 3)
        #expect(!released)
    }

    @Test func lettingGoEarlyDrainsBackToZeroWithNoPenalty() {
        var hold = FalHold()
        hold.press(at: start)
        hold.advance(to: start + 1.2)
        let completed = hold.release(at: start + 1.2)
        #expect(!completed)
        #expect(hold.isActive && hold.progress > 0.55)
        hold.advance(to: start + 1.2 + FalHold.drainDuration / 2)
        #expect(hold.progress > 0 && hold.progress < 0.35)
        hold.advance(to: start + 1.2 + FalHold.drainDuration)
        #expect(hold.progress == 0 && !hold.isActive && !hold.isDone)
        hold.press(at: start + 5)  // starts over from nothing
        hold.advance(to: start + 6)
        #expect(abs(hold.progress - 0.5) < 0.001)
    }

    @Test func pressingWhileItDrainsStartsOver() {
        var hold = FalHold()
        hold.press(at: start)
        hold.release(at: start + 1)
        hold.press(at: start + 1.1)
        #expect(hold.progress == 0)
        let completed = hold.advance(to: start + 3.1)
        #expect(completed)
    }

    @Test func aReleaseAfterTheEndStillCompletes() {
        var hold = FalHold()
        hold.press(at: start)
        let completed = hold.release(at: start + 2.5)
        #expect(completed)
        #expect(hold.isDone)
    }

    @Test func theHapticsGrowFromLightToMediumToSuccess() {
        var hold = FalHold()
        #expect(hold.pulse == 0)
        hold.press(at: start)
        #expect(hold.pulse == 1)
        hold.advance(to: start + 1.1)
        #expect(hold.pulse == 2)
        hold.advance(to: start + 2)
        #expect(hold.pulse == 3)
    }

    @Test func openingAtOnceCompletesAndResetStartsAgain() {
        var hold = FalHold()
        hold.finish()
        #expect(hold.isDone && hold.progress == 1)
        hold.reset()
        #expect(!hold.isDone && hold.progress == 0 && !hold.isActive)
    }
}

@MainActor
struct FalHistoryTests {
    private func defaults() -> UserDefaults {
        UserDefaults(suiteName: "fal-\(UUID().uuidString)")!
    }

    @Test func aFalIsAddedWithItsDayAndPoemNewestFirst() {
        let history = FalHistory(defaults: defaults())
        history.add(path: "/hafez/ghazal/sh1", on: TehranDay(number: 20_400))
        history.add(path: "/hafez/ghazal/sh255", on: TehranDay(number: 20_401))
        #expect(history.entries.map(\.path) == ["/hafez/ghazal/sh255", "/hafez/ghazal/sh1"])
        #expect(history.entries.first?.day == TehranDay(number: 20_401))
    }

    @Test func theSameGhazalTwiceOnOneDayIsOneEntryAtTheTop() {
        let history = FalHistory(defaults: defaults())
        history.add(path: "/hafez/ghazal/sh1", on: TehranDay(number: 20_400))
        history.add(path: "/hafez/ghazal/sh2", on: TehranDay(number: 20_400))
        history.add(path: "/hafez/ghazal/sh1", on: TehranDay(number: 20_400))
        #expect(history.entries.map(\.path) == ["/hafez/ghazal/sh1", "/hafez/ghazal/sh2"])
    }

    @Test func onlyTheNewestHundredAreKept() {
        let store = defaults()
        let history = FalHistory(defaults: store)
        for number in 0..<(FalHistory.limit + 5) { history.add(path: "/hafez/ghazal/sh\(number)", on: TehranDay(number: 20_000 + number)) }
        #expect(history.entries.count == FalHistory.limit)
        #expect(history.entries.first?.path == "/hafez/ghazal/sh\(FalHistory.limit + 4)")
        #expect(history.entries.last?.path == "/hafez/ghazal/sh5")
        #expect(FalHistory(defaults: store).entries.count == FalHistory.limit)
    }

    @Test func itIsKeptOnThePhoneAndNothingElseIsStored() throws {
        let store = defaults()
        FalHistory(defaults: store).add(path: "/hafez/ghazal/sh7", on: TehranDay(number: 20_400))
        #expect(FalHistory(defaults: store).entries.map(\.path) == ["/hafez/ghazal/sh7"])
        let saved = try JSONSerialization.jsonObject(with: try #require(store.data(forKey: FalHistory.defaultsKey))) as? [[String: Any]]
        #expect(Set(try #require(saved).flatMap(\.keys)) == ["day", "path"])
    }

    @Test func seedingMakesFalsOnDifferentDaysAndFreshForgetsThem() {
        let store = defaults()
        let history = FalHistory(defaults: store)
        history.seed(count: 4, paths: ["/hafez/ghazal/sh1", "/hafez/ghazal/sh2"], today: TehranDay(number: 20_400))
        #expect(history.entries.count == 4)
        #expect(Set(history.entries.map(\.day)).count == 4)
        #expect(history.entries.first?.day == TehranDay(number: 20_400))
        #expect(LaunchOptions.savedStateKeys.contains(FalHistory.defaultsKey))
    }
}

struct FalReadingsTests {
    @Test func aReadingIsFoundByPathAndAbsentOtherwise() {
        let readings = FalReadings(entries: ["/hafez/ghazal/sh1": "معنی"])
        #expect(readings.reading(for: "/hafez/ghazal/sh1") == "معنی")
        #expect(readings.reading(for: "/hafez/ghazal/sh2") == nil)
    }

    @Test func theBundledFileHasAReadingForEveryGhazal() throws {
        let readings = try FalReadings(bundle: .main)
        #expect(readings.count == 495)
    }

    @Test func aFirstSentenceStopsAtTheFirstFullStop() {
        #expect(FalReadings.firstSentence("هر چی رفته برمی‌گرده. صبر کن.") == "هر چی رفته برمی‌گرده.")
        #expect(FalReadings.firstSentence("بدون نقطه") == "بدون نقطه")
        #expect(FalReadings.firstSentence("آیا برمی‌گرده؟ شاید.") == "آیا برمی‌گرده؟")
    }
}

struct FalGhazalTests {
    private func poem(_ number: Int, recitations: Int = 3) -> IndexedPoem {
        IndexedPoem(id: number, catId: 1, path: "/hafez/ghazal/sh\(number)", first: "مصراع \(number)", couplets: 7, rhyme: "ور", recitations: recitations, number: number)
    }

    @Test func theNumberIsTheOneInThePath() {
        #expect(FalGhazal.number(ofPath: "/hafez/ghazal/sh255") == 255)
        #expect(FalGhazal.number(ofPath: "/hafez/ghazal/other") == nil)
    }

    @Test func aFixedNumberPicksThatGhazalAndOtherwiseOneOfThem() {
        let poems = (1...5).map { poem($0) }
        #expect(FalGhazal.pick(from: poems, fixed: 3)?.path == "/hafez/ghazal/sh3")
        #expect(FalGhazal.pick(from: poems, fixed: 99) == nil)
        let drawn = FalGhazal.pick(from: poems, fixed: nil)
        #expect(drawn.map { picked in poems.contains { $0.path == picked.path } } == true)
        #expect(FalGhazal.pick(from: [], fixed: nil) == nil)
    }

    @Test func theResultHasTheTagTheFirstCoupletTheNextTwoAndTheReading() {
        let couplets = (0..<5).map { Couplet(m1: "الف\($0)", m2: "ب\($0)") }
        let result = FalResult(path: "/hafez/ghazal/sh255", poem: Poem(id: 1, title: "غزل شمارهٔ ۲۵۵", path: "/hafez/ghazal/sh255", couplets: couplets), reading: "معنی", recitations: 2)
        #expect(result.tag == "حافظ · غزل ۲۵۵")
        #expect(result.first == couplets[0])
        #expect(result.next == [couplets[1], couplets[2]])
        #expect(result.reading == "معنی")
        #expect(result.canListen)
    }

    @Test func aGhazalWithNoRecitationHasNoListenButtonAndNoReadingHidesTheCard() {
        let couplets = [Couplet(m1: "الف", m2: "ب")]
        let result = FalResult(path: "/hafez/ghazal/sh1", poem: Poem(id: 1, title: "غزل شمارهٔ ۱", path: "/hafez/ghazal/sh1", couplets: couplets), reading: nil, recitations: 0)
        #expect(!result.canListen)
        #expect(result.reading == nil)
        #expect(result.next.isEmpty)
    }
}
