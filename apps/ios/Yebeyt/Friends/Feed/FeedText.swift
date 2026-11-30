import Foundation

/// The words of a feed item (Calm): «کیان یه بیت به اشتراک گذاشت» over «یک ساعت پیش».
enum FeedText {
    /// The line about what the friend did, without their name.
    static func action(_ item: FeedItem, now: Date = .now) -> String {
        switch item.type {
        case .repost: "یه بیت به اشتراک گذاشت"
        case .like: "یه بیت پسندید"
        case .daily: "معمای \(dailyDay(item.date, now: now)) رو با \(PersianDigits.string(item.tries ?? 1)) فرصت حل کرد"
        }
    }

    /// «کیان یه بیت به اشتراک گذاشت», for VoiceOver and tests.
    static func headline(_ item: FeedItem, now: Date = .now) -> String {
        "\(item.user.name) \(action(item, now: now))"
    }

    /// The day of a daily result: «امروز», «دیروز», else the date «۲۴ آبان» (the server takes results of up to two days ago).
    static func dailyDay(_ date: String?, now: Date = .now) -> String {
        let today = TehranDay(date: now)
        guard let date, let day = TehranDay(key: date) else { return "امروز" }
        if day == today { return "امروز" }
        return day == today.previous ? "دیروز" : day.shortLine
    }

    /// What a line of someone's page says: «پسندید · دیروز», «بازنشر کرد · ۳ روز پیش», «معمای امروز رو با ۲ فرصت حل کرد».
    static func activityLine(_ item: ActivityItem, now: Date = .now) -> String {
        let when = relativeTime(item.at, now: now)
        switch item.type {
        case .like: return "پسندید · \(when)"
        case .repost: return "بازنشر کرد · \(when)"
        case .daily: return "معمای \(dailyDay(item.date, now: now)) رو با \(PersianDigits.string(item.tries ?? 1)) فرصت حل کرد"
        }
    }

    /// «تو هم» is for today's puzzle only.
    static func isTodaysDaily(_ item: FeedItem, now: Date = .now) -> Bool {
        item.type == .daily && TehranDay(key: item.date ?? "") == TehranDay(date: now)
    }

    /// The poem path and the 0-based couplet of a couplet key «/hafez/ghazal/sh3#1».
    static func coupletRoute(of key: String) -> ReaderRoute? {
        guard let hash = key.lastIndex(of: "#"), let index = Int(key[key.index(after: hash)...]), index >= 0 else { return nil }
        let path = String(key[..<hash])
        return path.hasPrefix("/") && path.count > 1 ? ReaderRoute(path: path, couplet: index) : nil
    }

    /// «همین الان», «۱۰ دقیقه پیش», «یک ساعت پیش», «۳ ساعت پیش», «دیروز», «۳ روز پیش», then the date «۲۴ آبان».
    static func relativeTime(_ text: String, now: Date = .now) -> String {
        guard let date = ServerTime.date(from: text) else { return "" }
        let seconds = max(0, Int(now.timeIntervalSince(date)))
        switch seconds {
        case ..<60: return "همین الان"
        case ..<3600: return "\(PersianDigits.string(seconds / 60)) دقیقه پیش"
        case ..<86_400:
            let hours = seconds / 3600
            return hours == 1 ? "یک ساعت پیش" : "\(PersianDigits.string(hours)) ساعت پیش"
        case ..<172_800: return "دیروز"
        case ..<604_800: return "\(PersianDigits.string(seconds / 86_400)) روز پیش"
        default: return PersianDate.short(for: date)
        }
    }
}
