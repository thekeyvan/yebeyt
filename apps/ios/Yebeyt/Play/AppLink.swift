import SwiftUI

/// A link to yebeyt.com that the app opens itself: the board of a challenge («yebeyt.com/c/7KQ2») or a game that waits for
/// a second player («yebeyt.com/g/M4R9»). A tap on one in a chat opens it, and so does a Universal Link from outside
/// (`apple-app-site-association` of the site lists `/c/*` and `/g/*`).
enum AppLink: Equatable, Sendable {
    case challenge(String)
    case game(String)

    private static var pattern: Regex<(Substring, Substring, Substring)> {
        #/(?:https?://)?(?:www\.)?yebeyt\.com/([cg])/([0-9A-Za-z]{4})(?![0-9A-Za-z])/#
    }

    private init(kind: Substring, code: Substring) {
        self = kind == "c" ? .challenge(String(code)) : .game(String(code))
    }

    /// The first link in a text, nil when there is none.
    init?(in text: String) {
        guard let match = text.firstMatch(of: Self.pattern) else { return nil }
        self.init(kind: match.output.1, code: match.output.2)
    }

    /// The address the first link in a text opens («https://yebeyt.com/c/7KQ2»), nil when there is none.
    static func firstURL(in text: String) -> URL? {
        text.firstMatch(of: pattern).flatMap { URL(string: "https://yebeyt.com/\($0.output.1)/\($0.output.2)") }
    }

    /// The link of a tapped URL («https://yebeyt.com/g/M4R9»), nil for any other address.
    init?(url: URL) {
        guard let host = url.host()?.lowercased(), host == "yebeyt.com" || host == "www.yebeyt.com" else { return nil }
        self.init(in: url.absoluteString)
    }

    var code: String {
        switch self {
        case .challenge(let code), .game(let code): code
        }
    }

    /// What opens it over the tabs.
    var route: GameRoute {
        switch self {
        case .challenge(let code): .challenge(code)
        case .game(let code): .gameLink(code)
        }
    }

    /// The text with every link made a link (underlined, in `color`).
    static func linked(_ text: String, color: Color) -> AttributedString {
        var result = AttributedString(text)
        for match in text.matches(of: pattern) {
            guard let range = Range(match.range, in: result), let url = URL(string: "https://yebeyt.com/\(match.output.1)/\(match.output.2)") else { continue }
            result[range].link = url
            result[range].foregroundColor = color
            result[range].underlineStyle = .single
        }
        return result
    }
}
