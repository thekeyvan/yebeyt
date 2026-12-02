#if DEBUG
import Foundation

/// Debug launch arguments of push notifications: `-beytPush requests|chat:<username>|game:<id>` acts as if a notification with that
/// route was tapped (`chat:` and `game:` want `-beytSignedIn 1`; `game:<id>` is a مشاعره, `game:g1` the stub's game with Sara), and
/// `-beytPushAsk 1` shows our question «وقتی دوستت جواب داد خبرت کنیم؟» at once.
struct PushLaunchOptions {
    let route: PushRoute?
    let asks: Bool

    init(_ values: [String: Any]) {
        route = (values["beytPush"] as? String).flatMap(PushRoute.init(debug:))
        let ask = values["beytPushAsk"]
        asks = (ask as? Bool) == true || (ask as? Int) == 1 || (ask as? String) == "1"
    }

    static var fromProcess: PushLaunchOptions {
        PushLaunchOptions(EmptyBoard.launchArguments)
    }

    @MainActor func prepare() {
        if let route { PushCenter.shared.tapped(route) }
        if asks { PushPermission.shared.debugAsk() }
    }
}
#endif
