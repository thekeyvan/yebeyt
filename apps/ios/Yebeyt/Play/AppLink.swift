import SwiftUI

/// A link to yebeyt.com that the app opens itself: the board of a challenge («yebeyt.com/c/7KQ2»), a game that waits for a
/// second player («yebeyt.com/g/M4R9») or a friend's page («yebeyt.com/i/sara»). A tap on one in a chat opens it, and so does a
/// Universal Link from outside (`apple-app-site-association` of the site lists exactly `/c/*`, `/g/*` and `/i/*`).
enum AppLink: Equatable, Sendable {
    case challenge(String)
    case game(String)
    case person(String)

    private static var pattern: Regex<(Substring, Substring, Substring)> {
        #/(?:https?://)?(?:www\.)?yebeyt\.com/([cgi])/([0-9A-Za-z_.]+)/#
    }

    /// A code is four letters or digits; a username starts with a letter and has letters, digits, «_» and «.» (as everywhere else).
    private init?(kind: Substring, value: Substring) {
        switch kind {
        case "c" where Self.isCode(value): self = .challenge(String(value))
        case "g" where Self.isCode(value): self = .game(String(value))
        case "i" where Self.isUsername(value): self = .person(String(value))
        default: return nil
        }
    }

    private static func isCode(_ value: Substring) -> Bool {
        value.count == 4 && value.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber) }
    }

    private static func isUsername(_ value: Substring) -> Bool {
        guard let first = value.first, first.isASCII, first.isLetter else { return false }
        return value.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "_" || $0 == ".") }
    }

    /// Every link in a text with its range; a dot that ends a sentence («yebeyt.com/i/sara.») is not part of the name.
    private static func scan(_ text: String) -> [(range: Range<String.Index>, link: AppLink)] {
        text.matches(of: pattern).compactMap { match in
            var value = match.output.2
            var range = match.range
            while value.last == "." {
                value = value.dropLast()
                range = range.lowerBound..<text.index(before: range.upperBound)
            }
            return AppLink(kind: match.output.1, value: value).map { (range, $0) }
        }
    }

    /// The first link in a text, nil when there is none.
    init?(in text: String) {
        guard let first = Self.scan(text).first else { return nil }
        self = first.link
    }

    /// The address the first link in a text opens («https://yebeyt.com/c/7KQ2»), nil when there is none.
    static func firstURL(in text: String) -> URL? {
        scan(text).first?.link.url
    }

    /// The link of a tapped URL («https://yebeyt.com/g/M4R9»), nil for any other address.
    init?(url: URL) {
        guard let host = url.host()?.lowercased(), host == "yebeyt.com" || host == "www.yebeyt.com" else { return nil }
        self.init(in: url.absoluteString)
    }

    var code: String {
        switch self {
        case .challenge(let code), .game(let code), .person(let code): code
        }
    }

    var url: URL? {
        switch self {
        case .challenge(let code): URL(string: "https://yebeyt.com/c/\(code)")
        case .game(let code): URL(string: "https://yebeyt.com/g/\(code)")
        case .person(let username): URL(string: "https://yebeyt.com/i/\(username)")
        }
    }

    /// What opens it over the tabs; nil for a person's page, which opens in the خونه tab.
    var route: GameRoute? {
        switch self {
        case .challenge(let code): .challenge(code)
        case .game(let code): .gameLink(code)
        case .person: nil
        }
    }

    /// What VoiceOver says of the button over a bubble with this link.
    var accessibilityLabel: String {
        switch self {
        case .challenge: "باز کردن چالش"
        case .game: "باز کردن بازی"
        case .person: "باز کردن صفحه‌ی دوست"
        }
    }

    /// The text with every link made a link (underlined, in `color`).
    static func linked(_ text: String, color: Color) -> AttributedString {
        var result = AttributedString(text)
        for (textRange, link) in scan(text) {
            guard let range = Range(textRange, in: result), let url = link.url else { continue }
            result[range].link = url
            result[range].foregroundColor = color
            result[range].underlineStyle = .single
        }
        return result
    }
}
