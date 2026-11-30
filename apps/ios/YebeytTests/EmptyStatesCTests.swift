import Foundation
import Testing
@testable import Yebeyt

/// Slice «feat/empty-states», round C (friends, messages, me): the boards' launch arguments and the answers the fake server gives for them.
@MainActor
struct EmptyStatesCTests {
    private func implied(_ board: EmptyBoard) -> [String: Any] { EmptyBoard.merged(["beytEmpty": board.rawValue]) }

    @Test func theFriendsBoardsOpenTheirScreensSignedIn() {
        #expect(LaunchOptions(implied(.peopleNone)).peopleText == EmptyBoard.missingUsername)
        #expect(MessagesLaunchOptions(implied(.requests)).route == .requests)
        #expect(LaunchOptions(implied(.friends)).route == .friends)
        for board in [EmptyBoard.peopleNone, .requests, .friends, .inbox, .chatNew, .pickerSheet, .sharedDivan, .inviteNoName] {
            #expect(AccountLaunchOptions(implied(board)).signedIn, "\(board.rawValue) is signed in")
        }
    }

    @Test func theMessagesBoardsOpenTheirScreens() {
        #expect(MessagesLaunchOptions(implied(.inbox)).route == .inbox)
        #expect(MessagesLaunchOptions(implied(.chatNew)).route == .chat("sara.ghazal"))
        #expect(MessagesLaunchOptions(implied(.pickerSheet)).route == .chat("sara.ghazal"))
        #expect(MessagesLaunchOptions(implied(.sharedDivan)).route == .shared("sara.ghazal"))
        #expect(LaunchOptions(implied(.inboxGuest)).tab == .messages)
        #expect(!AccountLaunchOptions(implied(.inboxGuest)).signedIn, "a guest")
    }

    @Test func theMeBoardsOpenTheirScreens() {
        #expect(LaunchOptions(implied(.divan)).route == .divan && LaunchOptions(implied(.divan)).fresh)
        #expect(LaunchOptions(implied(.divanNone)).seedDivan && EmptyBoard.divanNone.divanStart == EmptyBoard.divanText)
        #expect(LaunchOptions(implied(.divanOffline)).seedDivan && EmptyBoard.divanOffline.poetrySession != nil)
        #expect(LaunchOptions(implied(.profileGuest)).tab == .me && !AccountLaunchOptions(implied(.profileGuest)).signedIn)
        #expect(LaunchOptions(implied(.inviteNoName)).route == .invite && EmptyBoard.inviteNoName.withoutUsername)
        #expect(EmptyBoard.divan.divanStart.isEmpty && !EmptyBoard.divan.withoutUsername)
    }

    @Test func theFakeServerAnswersEmptyForEachBoardAndOnlyForIt() {
        #expect(EmptyBoard.peopleNone.answer(path: "/v1/users/search")?.1 == #"{"items":[]}"#)
        #expect(EmptyBoard.requests.answer(path: "/v1/me/friend-requests")?.1.contains(#""items":[]"#) == true)
        #expect(EmptyBoard.friends.answer(path: "/v1/me/friends")?.1.contains(#""items":[]"#) == true)
        #expect(EmptyBoard.inbox.answer(path: "/v1/conversations")?.1.contains(#""items":[]"#) == true)
        #expect(EmptyBoard.inbox.answer(method: "POST", path: "/v1/conversations") == nil, "making a chat is answered as usual")
        #expect(EmptyBoard.chatNew.answer(path: "/v1/conversations/c-sara.ghazal/messages")?.1.contains(#""items":[]"#) == true)
        #expect(EmptyBoard.pickerSheet.answer(path: "/v1/conversations/c-sara.ghazal/messages") != nil)
        #expect(EmptyBoard.chatNew.answer(method: "POST", path: "/v1/conversations/c-sara.ghazal/messages") == nil, "a message sent is echoed as usual")
        #expect(EmptyBoard.sharedDivan.answer(path: "/v1/shared-divans/d-sara.ghazal/items")?.1.contains(#""items":[]"#) == true)
        #expect(EmptyBoard.sharedDivan.answer(method: "POST", path: "/v1/shared-divans/d-sara.ghazal/items") == nil)
        #expect(EmptyBoard.requests.answer(path: "/v1/me/friends") == nil)
        #expect(EmptyBoard.friends.answer(path: "/v1/me/friend-requests") == nil)
    }

    @Test func theNoUsernameBoardSignsInAPersonWithoutOne() {
        #expect(AccountLaunchOptions.debugUser.username == "niloofar")
        #expect(AccountLaunchOptions.debugUser.withoutUsername.username == nil)
        #expect(AccountLaunchOptions.debugUser.withoutUsername.id == AccountLaunchOptions.debugUser.id)
    }

    @Test func theOfflineDivanKeepsCouplesOfPoemsThePhoneDoesNotHave() {
        let marks = ReaderMarks(defaults: GameFixtures.defaults())
        EmptyBoard.divan.seed(marks: marks)
        #expect(marks.keptItems.isEmpty, "only the offline board adds them")
        EmptyBoard.divanOffline.seed(marks: marks)
        #expect(Set(marks.keptItems.map(\.key)) == Set(EmptyBoard.missingKept))
    }

    @Test func friendsAndTheInviteAreOpenedOnTheMeTab() {
        let app = AppModel(tab: .messages)
        app.openInvite()
        #expect(app.selectedTab == .me && app.mePath == [.invite])
    }

    @Test func signingOutPutsAwayTheScreensPushedOnTheMessagesTab() {
        let app = AppModel(tab: .messages, messagesPath: [.chat("c-sara.ghazal"), .friendRequests])
        app.signedOut()
        #expect(app.messagesPath.isEmpty, "a guest sees the tab's own screen, not a chat of the account that left")
        #expect(app.selectedTab == .messages)
    }
}
