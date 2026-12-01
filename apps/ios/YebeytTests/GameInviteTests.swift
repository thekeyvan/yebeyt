import Foundation
import Testing
@testable import Yebeyt

private func people(_ names: [String], cannotPlay: Set<String> = []) -> String {
    let items = names.map { #"{"username":"\#($0)","displayName":null,"avatar":null,"canPlay":\#(!cannotPlay.contains($0))}"# }
    return #"{"items":[\#(items.joined(separator: ","))],"nextCursor":null}"#
}

private let waiting = GameJSON.game(id: "made", status: "waiting", turn: nil)

/// Inviting to a game that waits, joining by the code of its link, and the invite block of the waiting screen.
@MainActor
struct GameInviteTests {
    private func rig(_ handler: @escaping @Sendable (StubServer.Request) -> StubServer.Response) -> (games: FriendGames, stub: StubServer, session: Session) {
        let stub = StubServer(handler)
        let session = Session(api: stub.api, store: KeychainStore(service: "com.yebeyt.tests.\(UUID().uuidString)"), fake: APIUser(
            id: "u1", username: "niloofar", displayName: nil, usernameChangedAt: nil, createdAt: "2026-11-23T08:00:00.000Z", providers: [.apple]
        ))
        return (FriendGames(session: session, now: { MessageClock.now }), stub, session)
    }

    @Test func inviteSendsTheUsernamesAndRemembersWhoGotTheCard() async throws {
        let (games, stub, _) = rig { request in
            request.path == "/v1/games" ? .json(201, #"{"game":\#(waiting),"invited":["sara.ghazal"],"skipped":[]}"#)
                : .json(200, #"{"invited":["kian_k"],"skipped":[{"username":"ghost","reason":"not_found"}]}"#)
        }
        _ = try await games.create(kind: .mosh, turnSeconds: 120, invite: ["sara.ghazal"])
        #expect(games.invitedByGame["made"] == ["sara.ghazal"])
        let result = try await games.invite("made", usernames: ["kian_k", "ghost"])
        #expect(result == GameInvited(invited: ["kian_k"], skipped: [GameCreated.Skipped(username: "ghost", reason: "not_found")]))
        let sent = try #require(stub.requests(to: "/v1/games/made/invite").first)
        #expect(sent.method == "POST" && sent.json["invite"] as? [String] == ["kian_k", "ghost"])
        #expect(games.invitedByGame["made"] == ["sara.ghazal", "kian_k"])
    }

    @Test func aRefusedInviteRemembersNothing() async {
        let (games, _, _) = rig { _ in .json(409, #"{"error":"game_not_waiting"}"#) }
        await #expect(throws: APIError.self) { _ = try await games.invite("made", usernames: ["kian_k"]) }
        #expect(games.invitedByGame["made"] == nil)
    }

    @Test func aGameLinkTakesTheSeatByItsCodeAndKeepsTheGame() async throws {
        let (games, stub, _) = rig { _ in .json(200, GameJSON.game(id: "g9", turn: nil)) }
        let joined = await games.join(code: "7kq3")
        #expect(try joined.get().id == "g9" && games.game("g9") != nil)
        let sent = try #require(stub.requests.first)
        #expect(sent.method == "POST" && sent.path == "/v1/games/by-code/7kq3/join")
    }

    @Test func aGameLinkThatCannotBeJoinedSaysWhy() async {
        let cases: [(StubServer.Response, JoinFailure)] = [
            (.json(404, #"{"error":"not_found"}"#), .gone), (.json(409, #"{"error":"game_full"}"#), .full), (.offline, .offline), (.json(503, #"{"error":"busy"}"#), .offline),
        ]
        for (answer, expected) in cases {
            let (games, _, _) = rig { _ in answer }
            let joined = await games.join(code: "7KQ3")
            #expect({ if case .failure(let reason) = joined { reason } else { nil } }() == expected)
        }
    }

    @Test func theBlockOffersThreeFriendsWhoCanPlayAndWereNotInvited() async {
        let (games, _, session) = rig { request in
            request.path == "/v1/games" ? .json(201, #"{"game":\#(waiting),"invited":["sara.ghazal"],"skipped":[]}"#)
                : .json(200, people(["sara.ghazal", "yebeyt", "kian_k", "mahsa.m", "bardia", "aryan"], cannotPlay: ["yebeyt"]))
        }
        _ = try? await games.create(kind: .mosh, turnSeconds: 120, invite: ["sara.ghazal"])  // she got the card when it was made
        let model = GameInviteModel(gameID: "made", games: games, session: session)
        await model.load()
        #expect(model.people.map(\.username) == ["kian_k", "mahsa.m", "bardia"])
    }

    @Test func invitingOnePersonSaysInvitedOnceAndSendsOnce() async {
        let (games, stub, session) = rig { request in
            request.path == "/v1/me/friends" ? .json(200, people(["kian_k"])) : .json(200, #"{"invited":["kian_k"],"skipped":[]}"#)
        }
        let model = GameInviteModel(gameID: "made", games: games, session: session)
        await model.load()
        #expect(model.state("kian_k") == .idle)
        #expect(await model.invite("kian_k") == nil)
        #expect(await model.invite("kian_k") == nil)
        #expect(model.state("kian_k") == .invited)
        #expect(stub.requests(to: "/v1/games/made/invite").count == 1)
    }

    @Test func aPersonWhoAlreadyHasTheCardCountsAsInvited() async {
        let (games, _, session) = rig { request in
            request.path == "/v1/me/friends" ? .json(200, people(["kian_k"])) : .json(200, #"{"invited":[],"skipped":[{"username":"kian_k","reason":"already_invited"}]}"#)
        }
        let model = GameInviteModel(gameID: "made", games: games, session: session)
        await model.load()
        #expect(await model.invite("kian_k") == nil)  // no line: it is «دعوت شد», as for a fresh invite
        #expect(model.state("kian_k") == .invited)
    }

    @Test func aSkippedOrFailedInviteGivesALineAndCanBePressedAgain() async {
        let answers = Recorded<Int>()
        let (games, _, session) = rig { request in
            if request.path == "/v1/me/friends" { return .json(200, people(["kian_k"])) }
            answers.add(1)
            return answers.all.count == 1 ? .json(200, #"{"invited":[],"skipped":[{"username":"kian_k","reason":"friends_only"}]}"#) : .offline
        }
        let model = GameInviteModel(gameID: "made", games: games, session: session)
        await model.load()
        #expect(await model.invite("kian_k") == "kian_k فقط از دوستاش دعوت به بازی می‌گیره")
        #expect(model.state("kian_k") == .idle)
        #expect(await model.invite("kian_k") != nil)
        #expect(model.state("kian_k") == .idle)
    }

    @Test func aPersonFoundWithMoreIsAddedAfterTheThreeAndInvited() async {
        let (games, stub, session) = rig { request in
            request.path == "/v1/me/friends" ? .json(200, people(["sara.ghazal"])) : .json(200, #"{"invited":["arian"],"skipped":[]}"#)
        }
        let model = GameInviteModel(gameID: "made", games: games, session: session)
        await model.load()
        let line = await model.add(FoundPerson(username: "arian", displayName: "آرین", avatar: nil, friendship: .none))
        #expect(line == nil && model.people.map(\.username) == ["sara.ghazal", "arian"] && model.state("arian") == .invited)
        #expect(stub.requests(to: "/v1/games/made/invite").first?.json["invite"] as? [String] == ["arian"])
    }
}
