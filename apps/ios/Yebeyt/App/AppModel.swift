import Observation

/// The five tabs, in bar order (the first sits at the right in right-to-left).
/// The raw value is the name used by the `-beytTab` debug launch argument.
enum Tab: String, CaseIterable, Sendable {
    case home, explore, games, messages, me

    /// The place in the bar, from the first tab.
    var index: Int { Tab.allCases.firstIndex(of: self) ?? 0 }

    var title: String {
        switch self {
        case .home: "خونه"
        case .explore: "کاوش"
        case .games: "بازی"
        case .messages: "پیام‌ها"
        case .me: "من"
        }
    }
}

@MainActor @Observable
final class AppModel {
    private(set) var selectedTab: Tab {
        didSet { if selectedTab != oldValue { previousTab = oldValue } }
    }
    /// The tab the person has just tapped, until it opens: the page that leaves is drawn heading the other way first.
    var arriving: Tab?
    /// The tab that was open before this one: the new page slides in from the side of its tab.
    private(set) var previousTab: Tab
    /// The badge of the «پیام‌ها» tab: the unread messages plus the incoming friend requests.
    var unreadCount: Int
    /// How many of `unreadCount` are friend requests.
    var friendRequestCount = 0
    /// The poem on screen in the full-screen reader, nil when it is closed.
    var reader: ReaderRoute?
    /// The screens pushed on the خونه tab: finding friends and a person's page.
    var homePath: [Destination]
    /// The screens pushed on the کاوش tab: the library, a book, a poet, search.
    var explorePath: [Destination]
    /// The screens pushed on the بازی tab: the catalog.
    var gamesPath: [Destination]
    /// The screens pushed on the من tab: the divan, privacy, the avatar, the invite, settings, badges.
    var mePath: [Destination]
    /// The screens pushed on the پیام‌ها tab: a chat, a shared divan.
    var messagesPath: [Destination]
    /// A line shown for a moment over the tabs («به دیوان من و سارا اضافه شد»); nil when none is.
    var toast: String? {
        didSet { if toast == nil { toastUndo = nil } }
    }
    /// The button of the toast («برگردون»); goes with it.
    private(set) var toastUndo: ToastUndo?
    /// Counts the toasts shown, so one shown again with the same line starts its time over.
    private(set) var toastSerial = 0
    /// The couplet that «به دیوان مشترک» was chosen for, over the tabs; nil when no sheet is open.
    var sharedTarget: SharedDivanTarget?
    /// The couplet of a shared divan that «بردار» was chosen for; that divan's screen asks before removing it.
    var sharedRemoval: SharedDivanRemoval?
    /// The couplet lifted by a long press outside the reader (the divan), shown over the tabs; nil when none is.
    var hold: HeldCouplet?
    /// What the iOS share sheet shows over the tabs, nil when it is closed.
    var share: ReaderModel.Share?
    /// The game open over the tabs, nil when none is.
    var game: GameRoute? {
        didSet {
            gameAsksBeforeLeaving = false
            leaveQuestionOpen = false
        }
    }
    /// The game in front is in a round that has started, so leaving it asks first (`LeaveGame`); its close button says so.
    var gameAsksBeforeLeaving = false
    /// The question «از بازی بری بیرون؟» is on screen: the game clock waits.
    var leaveQuestionOpen = false
    /// Another game that waits for «برو بیرون» (see `startGame`).
    var pendingGameStart: PendingGameStart?
    /// The text «پیدا کردن دوست» starts with (a debug launch can fill the field).
    var peopleStart = ""
    /// The text the library's search field starts with (a debug launch can fill it).
    var libraryStart = ""
    /// The text a section's search field starts with (a debug launch can fill it).
    var sectionStart = ""
    /// The text the divan's search field starts with (a debug launch can fill it).
    var divanStart = ""
    /// The tab of رده‌بندی that opens first (a debug launch can start on another).
    var leaderboardStart = LeaderboardModel.Tab.league
    #if DEBUG
    /// What a debug launch plays by itself before the game is shown (`-beytPlay`).
    var autoplay = GameAutoplay.none
    /// `-beytDailyMissing 1`: today's puzzle can't be picked.
    var dailyMissing = false
    /// `-beytStub 1`: the reader has one canned, silent recitation that starts at once.
    var stubsRecitations = false
    /// `-beytJigsawFails 1`: the جورچین round can't be made.
    var jigsawFails = false
    /// `-beytFalPoem <n>`: the fal always draws this ghazal.
    var falPoem: Int?
    /// `-beytRoute fal-opening`: the intro drawn as if the ring were this full (0 to 1), with no finger down.
    var falHoldPreview: Double?
    #endif

    init(
        tab: Tab = .home, unreadCount: Int = 0, reader: ReaderRoute? = nil, homePath: [Destination] = [], explorePath: [Destination] = [],
        gamesPath: [Destination] = [], mePath: [Destination] = [], messagesPath: [Destination] = [], game: GameRoute? = nil
    ) {
        selectedTab = tab
        previousTab = tab
        self.unreadCount = unreadCount
        self.reader = reader
        self.homePath = homePath
        self.explorePath = explorePath
        self.gamesPath = gamesPath
        self.mePath = mePath
        self.messagesPath = messagesPath
        self.game = game
    }

    /// Tapping the tab you are on goes back to its first screen.
    func select(_ tab: Tab) {
        if tab == selectedTab, tab == .home { homePath = [] }
        if tab == selectedTab, tab == .explore { explorePath = [] }
        if tab == selectedTab, tab == .games { gamesPath = [] }
        if tab == selectedTab, tab == .me { mePath = [] }
        if tab == selectedTab, tab == .messages { messagesPath = [] }
        selectedTab = tab
    }

    /// «برو به خونه»: back to the first screen of the خونه tab, whatever was pushed.
    func goHome() {
        homePath = []
        explorePath = []
        gamesPath = []
        mePath = []
        messagesPath = []
        selectedTab = .home
    }

    /// «پیدا کردن دوست» from a game's cover: the cover closes and the خونه tab shows the search.
    func openPeople() {
        game = nil
        homePath = [.people]
        selectedTab = .home
    }

    /// The account left: what was pushed on the پیام‌ها tab (a chat, a shared divan, the requests) was the account's, so the tab shows its own screen.
    func signedOut() {
        messagesPath = []
    }

    /// «دعوت با لینک»: the invite screen on the من tab, whichever tab asked.
    func openInvite() {
        game = nil
        selectedTab = .me
        mePath = [.invite]
    }

    func openReader(_ route: ReaderRoute) {
        hold = nil
        reader = route
    }

    /// The screens drawn without the tab bar, as on their boards: the privacy, avatar and invite screens.
    var showsTabBar: Bool {
        if selectedTab == .messages { return messagesPath.isEmpty }  // a chat and a shared divan are drawn without it
        guard selectedTab == .me, let top = mePath.last else { return true }
        return ![.privacy, .avatar, .invite].contains(top)
    }

    func closeReader() {
        reader = nil
    }

    /// The screen in front, by name, for bug reports: the reader or a game over the tabs, else the top screen of the
    /// selected tab.
    var currentScreen: ScreenName {
        if reader != nil { return .reader }
        if let game { return ScreenName(game) }
        let top: Destination? = switch selectedTab {
        case .home: homePath.last
        case .explore: explorePath.last
        case .games: gamesPath.last
        case .me: mePath.last
        case .messages: messagesPath.last
        }
        return top.map(ScreenName.init) ?? ScreenName(selectedTab)
    }

    /// A book chosen over the reader («اینا بدون اینترنت هم باز می‌شن»): the reader goes and the book opens in the کاوش tab.
    func openBook(id: Int) {
        reader = nil
        selectedTab = .explore
        explorePath = [.book(id)]
    }

    /// The reader's poet button: leaves the reader and opens the poet's page in the کاوش tab.
    func openPoet(slug: String) {
        reader = nil
        selectedTab = .explore
        explorePath = [.poet(slug)]
    }

    /// Switches to the پیام‌ها tab with the chat open (the entry of «پیام بده»; see `MessagesCenter.openChat`).
    func showChat(_ id: String) {
        reader = nil
        hold = nil
        selectedTab = .messages
        messagesPath = [.chat(id)]
    }

    func showToast(_ text: String, undo: ToastUndo? = nil) {
        toast = text
        toastUndo = undo
        toastSerial += 1
    }

    /// Starts another game over the one in front (the reader's «بازی با این بیت», and later a link or a notification): a round
    /// that has started would be thrown away, so that asks «از بازی بری بیرون؟» first (`leaveGameQuestion`); otherwise it starts at once.
    func startGame(_ start: @escaping () -> Void) {
        if gameAsksBeforeLeaving { pendingGameStart = PendingGameStart(start: start) } else { start() }
    }

    func play(_ route: GameRoute) {
        game = route
    }

    func closeGame() {
        game = nil
    }

    /// A link to yebeyt.com tapped in a chat or opened from outside (Universal Link): a challenge's board opens at once, an invite link opens the person's page, a game's
    /// link asks a guest for an account first (it joins the game). A round that has started asks before it is left (`startGame`).
    func open(_ link: AppLink, account: AccountModel) {
        switch link {
        case .challenge(let code): startGame { self.play(.challenge(code)) }
        case .game(let code): account.require(.games) { self.startGame { self.play(.gameLink(code)) } }
        case .person(let username): startGame { self.openPerson(username) }
        }
    }

    /// A friend's invite link: that person's page on the خونه tab, whatever is in front.
    func openPerson(_ username: String) {
        reader = nil
        hold = nil
        game = nil
        selectedTab = .home
        homePath = [.person(username)]
    }

    /// «بازی با این بیت»: leaves the reader and starts جورچین with that couplet.
    func playWithCouplet(poem: String, index: Int) {
        reader = nil
        game = .jigsaw(.couplet(poem: poem, index: index))
    }

    /// «بازی با این غزل»: leaves the reader and starts جورچین with the couplets of that poem.
    func playWithPoem(_ path: String) {
        reader = nil
        game = .jigsaw(.poem(path))
    }

    /// The text in the «پیام‌ها» badge; nil (badge hidden) when nothing is unread.
    var unreadBadgeText: String? {
        unreadCount > 0 ? PersianDigits.string(unreadCount) : nil
    }

    /// What VoiceOver says of the badge: the unread messages and the friend requests, each left out at zero.
    var unreadAccessibilityLabel: String? {
        let messages = max(unreadCount - friendRequestCount, 0)
        let parts = [
            messages > 0 ? "\(PersianDigits.string(messages)) پیام نخونده" : nil,
            friendRequestCount > 0 ? "\(PersianDigits.string(friendRequestCount)) درخواست دوستی" : nil,
        ]
        let label = parts.compactMap { $0 }.joined(separator: "، ")
        return label.isEmpty ? nil : label
    }
}
