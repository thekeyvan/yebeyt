import SwiftUI

/// The clock to the next puzzle: «۰۷:۱۲:۴۰», hours, minutes and seconds to Tehran midnight, in Persian digits.
enum DailyCountdown {
    static func text(seconds: TimeInterval) -> String {
        let left = max(0, Int(seconds.rounded(.up)))
        return [left / 3600, left / 60 % 60, left % 60].map { PersianDigits.string($0).leftPadded(to: 2) }.joined(separator: ":")
    }
}

private extension String {
    func leftPadded(to length: Int) -> String { String(repeating: PersianDigits.string(0), count: max(0, length - count)) + self }
}

/// What معمای امروز shows when it is opened after it was solved (board `EmptyDailyDone`): the check, the points, the clock to
/// tomorrow's puzzle, how many friends solved it too (only when the phone already knows), «یه بازی دیگه» and «کل بیت رو بخون».
struct DailyDoneView: View {
    let puzzle: DailyPuzzle
    let record: DailyRecord
    @Environment(AppModel.self) private var app
    @Environment(GameStats.self) private var stats
    @Environment(MyStats.self) private var myStats

    var body: some View {
        GameEmptyView(
            game: .daily, title: "امروز رو حل کردی!",
            message: "با \(PersianDigits.string(record.tries.count)) فرصت. رشته‌ات شد \(PersianDigits.string(stats.streak)) روز، فردا هم بیا که نشکنه.",
            action: EmptyAction("یه بازی دیگه") {
                app.closeGame()
                app.select(.games)
                app.gamesPath = [.gamesCatalog]
            },
            link: EmptyAction("کل بیت رو بخون") { app.openReader(ReaderRoute(path: puzzle.couplet.poem, couplet: puzzle.couplet.index)) },
            picture: { EmptyPictures.done(points: record.points) },
            extra: {
                VStack(spacing: 10) {
                    countdown
                    if let line = myStats.friendsLine { Text(line).font(.ui(13)).foregroundStyle(Tokens.Colors.muted).accessibilityIdentifier("dailyDoneFriends") }
                }
            }
        )
    }

    /// «معمای بعدی · فردا، برای همه با هم» and the time left, ticking each second.
    private var countdown: some View {
        TimelineView(.periodic(from: .now, by: 1)) { _ in
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text("معمای بعدی").font(.ui(13)).foregroundStyle(Tokens.Colors.white.opacity(0.7))
                    Text("فردا، برای همه با هم").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.white)
                }
                Spacer(minLength: 8)
                Text(DailyCountdown.text(seconds: stats.secondsUntilNextDay)).font(.title(30)).tracking(1).foregroundStyle(Tokens.Colors.white).padding(.top, 4)
                    .environment(\.layoutDirection, .leftToRight)
                    .accessibilityIdentifier("dailyCountdown")
            }
            .padding(.horizontal, 18).padding(.vertical, 14)
            .background(RoundedRectangle(cornerRadius: 22).fill(Tokens.Colors.ink))
        }
        .padding(.top, 4)
    }
}
