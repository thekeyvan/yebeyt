import Foundation
import Testing
@testable import Yebeyt

/// Slice «feat/empty-states», round A: what counts as «اینترنت نیست» (the connection or the server), and a poem that is not there.
@MainActor
struct EmptyStatesATests {
    private func session(_ handler: @escaping @Sendable (StubServer.Request) -> StubServer.Response) -> Session {
        signedInSession(StubServer(handler).api)
    }

    @Test func onlyTheConnectionAndTheServerAreOffline() {
        #expect(APIError.network.isOffline)
        #expect(APIError.busy(retryAfter: 3).isOffline)
        #expect(APIError.server(status: 500, code: nil, allowedAt: nil).isOffline)
        #expect(APIError.server(status: 503, code: nil, allowedAt: nil).isOffline)
        #expect(!APIError.server(status: 403, code: nil, allowedAt: nil).isOffline)
        #expect(!APIError.server(status: 404, code: .notFound, allowedAt: nil).isOffline)
        #expect(!APIError.server(status: 429, code: .rateLimited, allowedAt: nil).isOffline)
        #expect(!APIError.badResponse.isOffline)
    }

    @Test func aScreenIsOfflineOnlyForTheConnectionOrTheServer() async {
        func inbox(_ response: StubServer.Response) async -> InboxModel {
            let model = InboxModel(session: session { _ in response })
            await model.load()
            return model
        }
        let down = await inbox(.offline)
        #expect(down.phase.isFailed && down.failedOffline)
        let busy = await inbox(.json(503, #"{"error":"unavailable"}"#))
        #expect(busy.phase.isFailed && busy.failedOffline)
        let refused = await inbox(.json(403, #"{"error":"forbidden"}"#))
        #expect(refused.phase.isFailed && !refused.failedOffline)
    }

    @Test func theSharedDivanKeepsItsFriendsOnlyLineOnA403() async {
        let refused = SharedDivanModel(username: "sara", session: session { request in
            request.method == "POST" ? .json(403, #"{"error":"forbidden"}"#) : .json(200, #"{"items":[],"nextCursor":null}"#)
        })
        await refused.load()
        #expect(refused.phase == .failed(MessageCopy.friendsOnlyDivan) && !refused.failedOffline)
        let down = SharedDivanModel(username: "sara", session: session { _ in .offline })
        await down.load()
        #expect(down.failedOffline)
    }

    @Test func theFriendScreensTellTheConnectionFromARefusal() async {
        let requests = FriendRequestsModel(session: session { _ in .offline })
        await requests.load()
        #expect(requests.failedOffline)
        let refused = FriendRequestsModel(session: session { _ in .json(403, #"{"error":"forbidden"}"#) })
        await refused.load()
        #expect(!refused.failedOffline)
        let friends = FriendsListModel(session: session { _ in .json(500, "{}") })
        await friends.load()
        #expect(friends.failedOffline)
        let board = LeaderboardModel(session: session { _ in .json(403, #"{"error":"forbidden"}"#) })
        await board.load()
        #expect(board.offlineTabs.isEmpty)
        let offlineBoard = LeaderboardModel(session: session { _ in .offline })
        await offlineBoard.load()
        #expect(offlineBoard.offlineTabs == [.league])
    }

    @Test func aPoemThatIsNotThereIsMissingAndOneThatDidNotComeIsNot() {
        #expect(PoetryError.isMissing(PoetryError.notFound("/hafez/nothing/sh9")))
        #expect(!PoetryError.isMissing(PoetryError.badStatus(503)))
        #expect(!PoetryError.isMissing(URLError(.notConnectedToInternet)))
        #expect(!PoetryError.isMissing(PoetryError.missingResource("poets.json")))
    }
}
