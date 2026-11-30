import Foundation

/// `ContactPerson` of `POST /v1/people/contacts`: someone whose email is in my contacts, with where I stand with them.
/// `hashes` are the ones of the request that matched them (the phone's own input, so it can tell which contacts matched).
struct ContactPerson: Codable, Equatable, Identifiable, Sendable {
    var username: String
    var displayName: String?
    var avatar: AvatarParts?
    var friendship: Friendship
    var visibility: ProfileVisibility
    var following: Bool
    var hashes: [String]
    var canPlay = true

    private enum CodingKeys: String, CodingKey { case username, displayName, avatar, friendship, visibility, following, hashes, canPlay }

    var id: String { username }
    var name: String { displayName ?? username }
    var short: PersonShort { PersonShort(username: username, displayName: displayName, avatar: avatar, canPlay: canPlay) }
    /// Followed with one tap: a public page of someone I don't follow and am not a friend of.
    var canBeFollowed: Bool { visibility == .public && !following && friendship != .friends }
}

struct ContactMatches: Codable, Sendable {
    var items: [ContactPerson]
}

private struct ContactHashes: Encodable {
    var hashes: [String]
}

extension API {
    /// One call of at most `ContactHash.chunkSize` hashes. 429 `rate_limited`: five calls an hour.
    func contactMatches(hashes: [String], token: String) async throws -> [ContactPerson] {
        let found: ContactMatches = try await call("POST", "/v1/people/contacts", body: ContactHashes(hashes: hashes), token: token)
        return found.items
    }
}
