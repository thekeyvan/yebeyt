import Foundation
import Testing
@testable import Yebeyt

/// The game lines of a chat: what each message draws.
struct ChatGameLineTests {
    private let sara = ChatPerson(username: "sara.ghazal", displayName: "سارا", avatar: nil, online: nil)

    private func message(kind: ChatMessage.Kind = .game, fromMe: Bool = false, payload: String) throws -> ChatMessage {
        try MessageJSON.decoded(MessageJSON.message(id: "m1", kind: kind.rawValue, fromMe: fromMe, payload: payload))
    }

    private func card(_ message: ChatMessage, game: FriendGame? = nil, myID: String? = "u1") -> ChatGameLine? {
        ChatGameLine.make(message: message, other: sara, game: game, me: "niloofar", myID: myID)
    }

    private func game(_ json: String) throws -> FriendGame { try GameJSON.decoded(json) }

    @Test func anInvitationToAGameYouCanJoinHasBozanBarim() throws {
        let invite = try message(payload: #"{"event":"game_invite","gameId":"g1","kind":"mosh","code":"M4R9"}"#)
        let waiting = try game(GameJSON.game(status: "waiting", players: [GameJSON.player("sara.ghazal", name: "سارا", seat: 0)], turn: nil))
        let expected = ChatGameLine.invite(text: "سارا دعوتت کرد به مشاعره", button: ChatGameLine.Button(title: "بزن بریم", action: .join(gameID: "g1")))
        #expect(card(invite) == expected)
        #expect(card(invite, game: waiting) == expected)  // while it waits for the second player
    }

    @Test func anInvitationOfMineOpensTheGame() throws {
        let invite = try message(fromMe: true, payload: #"{"event":"game_invite","gameId":"g1","kind":"duel","code":"M4R9"}"#)
        #expect(card(invite) == .invite(text: "دعوتش کردی به بازی رودررو", button: ChatGameLine.Button(title: "ببین", action: .open(gameID: "g1"))))
    }

    @Test func aMoshGameThatStartedIsTheCardOfTheBoard() throws {
        let invite = try message(payload: #"{"event":"game_invite","gameId":"g1","kind":"mosh","code":"M4R9"}"#)
        let active = try game(GameJSON.game(moves: [GameJSON.sara]))
        guard case .mosh(let state, let id)? = card(invite, game: active) else { Issue.record("not the mosh card"); return }
        #expect(id == "g1" && state.isMyTurn && state.requiredLetter == "د" && state.turnLine == "نوبت توئه، با حرف «د»")
        #expect(state.roundLine == "دور ۲ · تا فردا")
    }

    @Test func aFinishedMoshGameKeepsItsCardWithTheResult() throws {
        let invite = try message(payload: #"{"event":"game_invite","gameId":"g1","kind":"mosh","code":"M4R9"}"#)
        let done = try game(GameJSON.game(status: "done", winner: "niloofar", reason: "resigned", turn: nil, moves: [GameJSON.sara]))
        guard case .mosh(let state, _)? = card(invite, game: done) else { Issue.record("not the mosh card"); return }
        #expect(state.isDone && state.outcomeTitle == "بردی!" && state.endLine == "سارا کم آورد")
        let duel = try message(payload: #"{"event":"game_invite","gameId":"d1","kind":"duel","code":"D4EL"}"#)
        let duelDone = try game(GameJSON.game(id: "d1", kind: "duel", turnSeconds: 8, status: "done", winner: "sara.ghazal", reason: "finished", turn: nil))
        #expect(card(duel, game: duelDone) == .invite(text: "بازی رودررو با سارا · سارا برد", button: nil))
    }

    @Test func aDuelThatIsOnCanBeOpenedAgain() throws {
        let invite = try message(payload: #"{"event":"game_invite","gameId":"d1","kind":"duel","code":"D4EL"}"#)
        let active = try game(GameJSON.game(id: "d1", kind: "duel", turnSeconds: 8, turn: nil))
        #expect(card(invite, game: active) == .invite(text: "بازی رودررو با سارا · الان در جریانه", button: ChatGameLine.Button(title: "بزن بریم", action: .open(gameID: "d1"))))
    }

    @Test func theResultOfAChallengeIsALine() throws {
        let result = try message(payload: #"{"event":"challenge_result","code":"7KQ2","game":"jigsaw","score":7,"seconds":90}"#)
        #expect(card(result) == .line("سارا توی چالشت ۷ از ۱۰ گرفت"))
        let mine = try message(fromMe: true, payload: #"{"event":"challenge_result","code":"7KQ2","game":"poet","score":9,"seconds":50}"#)
        #expect(card(mine) == .line("توی چالش سارا ۹ از ۱۰ گرفتی"))
    }

    @Test func aGameThatEndedIsALineWithWhoWon() throws {
        func ended(by: String?) throws -> ChatMessage {
            let winner = by.map { #","by":"\#($0)""# } ?? ""
            return try message(kind: .system, payload: #"{"event":"game_ended","gameId":"g1","kind":"mosh","reason":"timeout"\#(winner)}"#)
        }
        #expect(card(try ended(by: "u1")) == .line("مشاعره با سارا تموم شد · بردی!"))
        #expect(card(try ended(by: "u2")) == .line("مشاعره با سارا تموم شد · سارا برد"))
        #expect(card(try ended(by: nil)) == .line("مشاعره با سارا تموم شد · مساوی"))
    }

    @Test func otherMessagesAreNotGameLines() throws {
        let text = try MessageJSON.decoded(MessageJSON.message(id: "m1", text: "سلام"))
        #expect(card(text) == nil)
        #expect(card(try message(payload: #"{"event":"something_new"}"#)) == nil)
    }

    @Test func thePayloadOfAGameMessageIsDecoded() throws {
        let invite = try message(payload: #"{"event":"game_invite","gameId":"g1","kind":"mosh","code":"M4R9"}"#)
        #expect(invite.payload?.gameId == "g1" && invite.payload?.code == "M4R9" && invite.payload?.kind == "mosh")
        let result = try message(payload: #"{"event":"challenge_result","code":"7KQ2","game":"jigsaw","score":7,"seconds":90}"#)
        #expect(result.payload?.score == 7 && result.payload?.seconds == 90 && result.payload?.game == "jigsaw")
    }

    @Test func theLastLetterOfACoupletIsFoundWithItsMarks() {
        let text = "رقم مهر تو بر چهره‌ی ما پیدا بُود"
        let range = MoshLetters.lastLetterRange(in: text)
        #expect(range.map { String(text[$0]) } == "د")
        #expect(MoshLetters.lastLetterRange(in: "۱۲ …") == nil)
        let trailing = "پیدا بود…"
        #expect(MoshLetters.lastLetterRange(in: trailing).map { String(trailing[$0]) } == "د")
    }
}

/// The links of a challenge and of a game in a message or from outside the app.
struct AppLinkTests {
    @Test func aChallengeLinkIsFoundInTheLineOfTheChat() {
        #expect(AppLink(in: "نیلوفر تو رو به جورچین بیت چالش کشید · yebeyt.com/c/7KQ2") == .challenge("7KQ2"))
        #expect(AppLink(in: "https://yebeyt.com/c/7kq2 ببین") == .challenge("7kq2"))
        #expect(AppLink(in: "https://www.yebeyt.com/c/AB12") == .challenge("AB12"))
    }

    @Test func aGameLinkIsFoundToo() {
        #expect(AppLink(in: "بیا مشاعره کنیم · https://yebeyt.com/g/M4R9") == .game("M4R9"))
        #expect(AppLink(in: "yebeyt.com/g/m4r9") == .game("m4r9"))
    }

    @Test func anInviteLinkGivesTheUsername() {
        #expect(AppLink(in: "بیا یه بیت · https://yebeyt.com/i/sara.ghazal") == .person("sara.ghazal"))
        #expect(AppLink(in: "yebeyt.com/i/Kian_k9") == .person("Kian_k9"))
        #expect(AppLink(in: "yebeyt.com/i/sara.") == .person("sara"))  // the dot ends the sentence
        #expect(AppLink(in: "yebeyt.com/i/_sara") == nil)
        #expect(AppLink(in: "yebeyt.com/i/") == nil)
        #expect(AppLink.person("sara").route == nil)
        #expect(AppLink.firstURL(in: "ببین yebeyt.com/i/sara.") == URL(string: "https://yebeyt.com/i/sara"))
    }

    @Test func aTextWithoutALinkOfTheAppHasNone() {
        #expect(AppLink(in: "سلام") == nil)
        #expect(AppLink(in: "yebeyt.com/c/7KQ2X") == nil)  // five characters are not a code
        #expect(AppLink(in: "yebeyt.com/g/M4R") == nil)
        #expect(AppLink(in: "other.com/c/7KQ2") == nil)
    }

    @Test func aTappedUrlGivesItsLinkOnlyOnYebeytCom() {
        #expect(AppLink(url: URL(string: "https://yebeyt.com/c/7KQ2")!) == .challenge("7KQ2"))
        #expect(AppLink(url: URL(string: "https://yebeyt.com/g/M4R9")!) == .game("M4R9"))
        #expect(AppLink(url: URL(string: "https://www.yebeyt.com/g/M4R9")!) == .game("M4R9"))
        #expect(AppLink(url: URL(string: "https://example.com")!) == nil)
        #expect(AppLink(url: URL(string: "https://example.com/g/M4R9")!) == nil)
        #expect(AppLink(url: URL(string: "https://yebeyt.com/i/sara")!) == .person("sara"))
        #expect(AppLink(url: URL(string: "https://yebeyt.com/i/9sara")!) == nil)  // a name starts with a letter
        #expect(AppLink(url: URL(string: "https://yebeyt.com/h/sara")!) == nil)
        #expect(AppLink(url: URL(string: "com.googleusercontent.apps.123:/oauth")!) == nil)  // Google sign-in coming back
    }

    @Test func eachLinkOpensItsOwnScreen() {
        #expect(AppLink.challenge("7KQ2").route == .challenge("7KQ2"))
        #expect(AppLink.game("M4R9").route == .gameLink("M4R9"))
    }

    @Test func theLinksInATextAreMadeLinks() {
        let text = "چالش · yebeyt.com/c/7KQ2 یا yebeyt.com/g/M4R9"
        let linked = AppLink.linked(text, color: .black)
        #expect(linked.runs.compactMap(\.link) == [URL(string: "https://yebeyt.com/c/7KQ2")!, URL(string: "https://yebeyt.com/g/M4R9")!])
        #expect(String(linked.characters) == text)
        #expect(AppLink.linked("سلام", color: .black).runs.compactMap(\.link).isEmpty)
    }

    @Test func aJoinedGameOpensByItsKind() {
        let players = [GamePlayer(username: "niloofar", seat: 0)]
        #expect(FriendGame(id: "g1", kind: .mosh, turnSeconds: 120, status: .active, players: players).route == .mosh("g1"))
        #expect(FriendGame(id: "d1", kind: .duel, turnSeconds: 8, status: .active, players: players).route == .duel("d1"))
        #expect(FriendGame(id: "f1", kind: .fal, turnSeconds: 2, status: .active, players: players).route == .fal(.pair(FalPairStart(gameID: "f1"))))
    }
}
