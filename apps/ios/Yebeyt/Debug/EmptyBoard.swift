#if DEBUG
import Foundation

/// `-beytEmpty <BoardName>` (a board of design/canvas/project/Empty*.dc.html) forces the condition of that empty screen
/// on the screen it belongs to, with the fake backends: the launch arguments it implies (`-beytRoute`, `-beytTab`,
/// `-beytSignedIn`) are added unless given, so every launcher reads them as if they were typed. The rest is read where
/// the condition lives: the fake server answers an empty feed or is unreachable (`DebugBackend`), the poetry store's
/// network is down or never answers (`poetrySession`), and a search field starts with its text (`AppModel`).
enum EmptyBoard: String, CaseIterable {
    case homeFriends = "EmptyHomeFriends"
    case searchStart = "EmptySearchStart"
    case searchNone = "EmptySearchNone"
    case libraryNone = "EmptyLibraryNone"
    case sectionNone = "EmptySectionNone"
    case notFound = "EmptyNotFound"
    case poemOffline = "EmptyPoemOffline"
    case readerLoading = "EmptyReaderLoading"
    case offline = "EmptyOffline"

    /// The text the board's search field holds.
    static let searchText = "سمرقندو بخارا"
    /// A poem the phone does not have (its book is not bundled), so it has to come from the network.
    static let missingPoem = "/saadi/divan/ghazal/sh12"

    /// The launch arguments the board stands for.
    private var implied: [String: String] {
        switch self {
        case .homeFriends: ["beytTab": "home", "beytSignedIn": "1"]
        case .searchStart: ["beytRoute": "search:"]
        case .searchNone: ["beytRoute": "search:\(Self.searchText)"]
        case .libraryNone: ["beytRoute": "library"]
        case .sectionNone: ["beytRoute": "section:/hafez/ghazal"]
        case .notFound: ["beytRoute": "book:/nope"]
        case .poemOffline, .readerLoading: ["beytRoute": "poem:\(Self.missingPoem)"]
        case .offline: ["beytRoute": "inbox", "beytSignedIn": "1"]
        }
    }

    /// What the library's search field starts with.
    var libraryStart: String { self == .libraryNone ? "شاملو" : "" }
    /// What a section's search field starts with.
    var sectionStart: String { self == .sectionNone ? "کوسه" : "" }

    /// The fake server cannot be reached.
    var serverOffline: Bool { self == .offline }

    /// What the fake server answers instead of its usual answer, nil to answer as usual.
    func answer(path: String) -> (Int, String)? {
        if self == .homeFriends, path == "/v1/feed" { return (200, #"{"items":[],"nextCursor":null}"#) }
        return nil
    }

    /// The network of the poetry store: down for a poem that is not on the phone, or never answering.
    var poetrySession: URLSession? {
        guard self == .poemOffline || self == .readerLoading else { return nil }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [self == .poemOffline ? NoNetwork.self : NeverAnswers.self]
        return URLSession(configuration: configuration)
    }

    init?(_ values: [String: Any]) {
        guard let name = values["beytEmpty"] as? String, let board = EmptyBoard(rawValue: name) else { return nil }
        self = board
    }

    /// The launch arguments of the process with those a `-beytEmpty` board implies: the one place every launcher reads them from.
    static var launchArguments: [String: Any] { merged(UserDefaults.standard.dictionaryRepresentation()) }

    /// `values` with the arguments of its `-beytEmpty` board added, those given staying as they are.
    static func merged(_ values: [String: Any]) -> [String: Any] {
        var values = values
        if let board = EmptyBoard(values) {
            for (key, value) in board.implied where values[key] == nil { values[key] = value }
        }
        return values
    }

    private final class NoNetwork: URLProtocol {
        override class func canInit(with request: URLRequest) -> Bool { true }
        override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
        override func startLoading() { client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet)) }
        override func stopLoading() {}
    }

    private final class NeverAnswers: URLProtocol {
        override class func canInit(with request: URLRequest) -> Bool { true }
        override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
        override func startLoading() {}
        override func stopLoading() {}
    }
}
#endif
