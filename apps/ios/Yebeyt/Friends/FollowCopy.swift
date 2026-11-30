import Foundation

/// The words of following (the owner's copy on the boards `PersonPublic`, `PeopleStart` and the feed of `EmptyHomeFriends`).
enum FollowCopy {
    static let follow = "دنبال کن"
    static let following = "دنبالش می‌کنی"

    static func title(following: Bool) -> String { following ? Self.following : follow }

    /// The line under a suggested person: why they are suggested.
    static func line(_ why: PersonSuggestion.Why) -> String {
        switch why {
        case .taste: "شاعرهای محبوبتون یکیه"
        case .league: "توی لیگ تو هست"
        case .friends: "دوست دوستاته"
        }
    }

    static let privatePage = "صفحه‌ش خصوصیه؛ دوستی بخواه."

    /// The line a failed follow shows as a toast.
    @MainActor static func toast(for error: APIError) -> String {
        if error.code == .pageIsPrivate { return privatePage }
        return FriendCopy.toast(for: error)
    }
}
