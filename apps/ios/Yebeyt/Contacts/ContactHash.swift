import CryptoKit
import Foundation

/// How an address of the phone's contacts becomes what the server is asked: the address trimmed and lower-cased (dots and
/// plus parts kept, as the server does), then its SHA-256 as 64 lower-case hex digits. The address itself never leaves the phone.
enum ContactHash {
    /// A call takes at most this many hashes.
    static let chunkSize = 1000
    /// The server allows 5 calls an hour, so one search sends at most 5 chunks (5000 addresses); a phone with more sends
    /// the first ones.
    static let maxChunks = 5
    /// Apple's relay addresses are never matched on the server, so they are not sent.
    static let relaySuffix = "@privaterelay.appleid.com"

    static func normalize(_ email: String) -> String {
        email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    }

    static func hash(_ email: String) -> String {
        SHA256.hash(data: Data(normalize(email).utf8)).map { String(format: "%02x", $0) }.joined()
    }

    /// An address worth sending: not empty and not a relay address.
    static func isSendable(_ email: String) -> Bool {
        let normal = normalize(email)
        return !normal.isEmpty && !normal.hasSuffix(relaySuffix)
    }

    /// `hashes` without repeats, in order, in calls of at most `chunkSize`, at most `maxChunks` of them.
    static func chunks(_ hashes: [String]) -> [[String]] {
        var seen = Set<String>()
        let unique = hashes.filter { seen.insert($0).inserted }.prefix(chunkSize * maxChunks)
        return stride(from: 0, to: unique.count, by: chunkSize).map { Array(unique.dropFirst($0).prefix(chunkSize)) }
    }
}
