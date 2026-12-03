import GoogleSignIn
import SwiftUI
import UIKit

@main
struct YebeytApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @Environment(\.scenePhase) private var scenePhase
    @State private var model: AppModel
    @State private var poetry: PoetryStore
    @State private var library: Library
    @State private var progress: ReadingProgress
    @State private var follows: Follows
    @State private var corpus = CorpusStore()
    @State private var marks: ReaderMarks
    @State private var textSettings: TextSettingsStore
    @State private var deck: GameDeck
    @State private var gameStats: GameStats
    @State private var accounts: AccountSetup
    @State private var achievements: Achievements
    @State private var avatar: AvatarStore
    @State private var privacy: PrivacyStore
    @State private var divanSync: DivanSync
    @State private var reactionsSync: ReactionsSync
    @State private var scoreSync: ScoreSync
    @State private var myStats: MyStats
    @State private var blocked: BlockedPeople
    @State private var feedback: FeedbackCenter
    @State private var messages: MessagesCenter
    @State private var friendGames: FriendGames
    @State private var pushRegistration: PushRegistration
    @State private var resolver: CoupletResolver
    @State private var falHistory: FalHistory
    private let falReadings: FalReadings
    #if DEBUG
    private let showsStickers: Bool
    private let feedbackOpen: FeedbackLaunchOptions.Open?
    #endif

    init() {
        #if DEBUG
        let options = LaunchOptions.fromProcess
        if options.fresh { LaunchOptions.resetSavedState() }
        options.empty?.seedPrivacy()
        #endif
        NetworkMonitor.shared.start()
        ScreenRecorder.removeStaleFiles()
        let textSettings = TextSettingsStore()
        _textSettings = State(initialValue: textSettings)
        _progress = State(initialValue: ReadingProgress())
        _follows = State(initialValue: Follows())
        let marks = ReaderMarks()
        _marks = State(initialValue: marks)
        do {
            #if DEBUG
            let store = try PoetryStore(session: options.empty?.poetrySession ?? .shared)
            #else
            let store = try PoetryStore()
            #endif
            _poetry = State(initialValue: store)
            _resolver = State(initialValue: CoupletResolver(store: store))
        } catch {
            fatalError("The bundled poetry data is unreadable: \(error)")  // a packaging bug, not a runtime condition
        }
        let library: Library
        do {
            library = try Library()
        } catch {
            fatalError("The bundled library data is unreadable: \(error)")  // a packaging bug, not a runtime condition
        }
        _library = State(initialValue: library)
        let gameDeck: GameDeck
        do {
            let names = Dictionary(library.poets.map { ($0.slug, $0.name) }, uniquingKeysWith: { first, _ in first })
            gameDeck = try GameDeck(poetNames: names)
            _deck = State(initialValue: gameDeck)
        } catch {
            fatalError("The bundled game deck is unreadable: \(error)")  // a packaging bug, not a runtime condition
        }
        #if DEBUG
        showsStickers = options.route == .stickers
        let screens = options.destinations(in: library)
        let appModel = AppModel(
            tab: options.tab ?? (options.route?.isMe == true ? .me : options.route.map(\.isGames) == true ? .games : screens.isEmpty && options.route?.isFal != true ? .home : .explore),
            unreadCount: options.unread ?? 0, reader: options.reader, homePath: options.homePath, explorePath: screens, gamesPath: options.gamesPath,
            mePath: options.mePath, game: options.game
        )
        appModel.autoplay = options.autoplay
        appModel.falPoem = options.falPoem
        appModel.falHoldPreview = options.falHoldPreview
        appModel.dailyMissing = options.dailyMissing
        appModel.stubsRecitations = options.stubsRecitations
        appModel.jigsawFails = options.jigsawFails
        appModel.leaderboardStart = options.board
        appModel.peopleStart = options.peopleText
        appModel.libraryStart = options.empty?.libraryStart ?? ""
        appModel.sectionStart = options.empty?.sectionStart ?? ""
        appModel.divanStart = options.empty?.divanStart ?? ""
        let stats = options.today.map { today in GameStats(now: { today.noon }) } ?? GameStats()
        let falHistory = FalHistory()
        if let count = options.seedFals { falHistory.seed(count: count, paths: LaunchOptions.sampleFalPaths, today: stats.today) }
        options.empty?.seed(stats: stats, deck: gameDeck)
        #else
        let appModel = AppModel()
        let stats = GameStats()
        let falHistory = FalHistory()
        #endif
        _falHistory = State(initialValue: falHistory)
        do {
            falReadings = try FalReadings(bundle: .main)
        } catch {
            fatalError("The bundled fal readings are unreadable: \(error)")  // a packaging bug, not a runtime condition
        }
        _model = State(initialValue: appModel)
        _gameStats = State(initialValue: stats)
        let accounts = AccountSetup(stats: stats)
        _accounts = State(initialValue: accounts)
        let achievements = Achievements()
        _achievements = State(initialValue: achievements)
        stats.rightAnswerHandler = { slug in achievements.recordRight(poetSlug: slug) }
        stats.roundHandler = { game, right, total in achievements.recordRound(game: game, right: right, of: total) }
        _avatar = State(initialValue: AvatarStore(session: accounts.session))
        _privacy = State(initialValue: PrivacyStore(session: accounts.session))
        _divanSync = State(initialValue: DivanSync(marks: marks, session: accounts.session))
        let reactions = ReactionsSync(marks: marks, session: accounts.session)
        _reactionsSync = State(initialValue: reactions)
        let scores = ScoreSync(session: accounts.session)
        accounts.account.onSwitched = { old, new in
            reactions.transfer(from: old, to: new)
            scores.transfer(from: old, to: new)
        }
        let myStats = MyStats(local: stats, session: accounts.session)
        scores.didSend = { Task { await myStats.refresh() } }
        stats.finishedRoundHandler = { kind, points in
            if let game = ScoreGame(kind) { scores.report(game, points: points) }
        }
        stats.finishedDailyHandler = { day, solved, tries, points in scores.reportDaily(on: day, solved: solved, tries: tries, points: points) }
        _scoreSync = State(initialValue: scores)
        _myStats = State(initialValue: myStats)
        _blocked = State(initialValue: BlockedPeople(session: accounts.session))
        #if DEBUG
        if options.seedDivan { marks.seedDivan() }
        options.empty?.seed(marks: marks)
        let feedbackOptions = FeedbackLaunchOptions.fromProcess
        feedbackOpen = feedbackOptions.open
        let feedback = feedbackOptions.makeCenter(app: appModel, text: textSettings, session: accounts.session)
        #else
        let feedback = FeedbackCenter(app: appModel, text: textSettings, session: accounts.session)
        #endif
        feedback.presenter = FeedbackSheetPresenter()
        _feedback = State(initialValue: feedback)
        #if DEBUG
        let center = MessagesCenter(session: accounts.session, sockets: MessagesLaunchOptions.fromProcess.sockets)
        MessagesLaunchOptions.fromProcess.prepare(center: center, app: appModel)
        #else
        let center = MessagesCenter(session: accounts.session)
        #endif
        center.onUnread = {
            appModel.unreadCount = $0
            PushPermission.shared.setBadge($0)
        }
        center.show = { appModel.showChat($0) }
        center.onRequests = { appModel.friendRequestCount = $0 }
        center.onToast = { appModel.showToast($0) }
        _messages = State(initialValue: center)
        let games = FriendGames(session: accounts.session)
        games.sendLive = { [weak center] in await center?.sendLive($0) ?? false }
        games.toast = { appModel.showToast($0) }
        center.onLive = { games.handle($0) }
        center.onLiveReady = { Task { await games.reconnected() } }
        _friendGames = State(initialValue: games)
        let registration = PushRegistration(session: accounts.session)
        _pushRegistration = State(initialValue: registration)
        PushWiring.connect(registration: registration, session: accounts.session, app: appModel, messages: center)
        #if DEBUG
        PlayLaunchOptions.fromProcess.prepare(app: appModel)
        PushLaunchOptions.fromProcess.prepare()
        #endif
    }

    var body: some Scene {
        WindowGroup {
            content
                .environment(model)
                .environment(poetry)
                .environment(library)
                .environment(progress)
                .environment(follows)
                .environment(corpus)
                .environment(marks)
                .environment(textSettings)
                .environment(deck)
                .environment(gameStats)
                .environment(achievements)
                .environment(avatar)
                .environment(privacy)
                .environment(divanSync)
                .environment(reactionsSync)
                .environment(scoreSync)
                .environment(myStats)
                .environment(blocked)
                .environment(feedback)
                .environment(messages)
                .environment(friendGames)
                .environment(resolver)
                .environment(falHistory)
                .environment(\.falReadings, falReadings)
                .environment(accounts.session)
                .environment(accounts.account)
                .environment(accounts.pictures)
                .environment(accounts.taste)
                .environment(accounts.onboarding)
                .environment(\.layoutDirection, .rightToLeft)
                .environment(\.locale, Locale(identifier: "fa_IR"))
                // Light, except over the dark reader theme: then the status bar text turns light.
                .preferredColorScheme(model.reader != nil && textSettings.settings.theme.isDark ? .dark : .light)
                .font(.ui(16))
                .tint(Tokens.Colors.lapis)
                // A link to a challenge or a game (`yebeyt.com/c/…`, `/g/…`, `/i/…`) opens it; anything else is Google sign-in coming back.
                .onOpenURL { url in
                    if let link = AppLink(url: url) { model.open(link, account: accounts.account) } else { GIDSignIn.sharedInstance.handle(url) }
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    if let url = activity.webpageURL, let link = AppLink(url: url) { model.open(link, account: accounts.account) }
                }
                // Shake-to-undo is switched off once the app is active (a setting made in `App.init` doesn't take effect: the flag
                // stays on until something sets it again), and again when the keyboard is up, as a hardware keyboard never shows one.
                .onReceive(NotificationCenter.default.publisher(for: UIApplication.didBecomeActiveNotification)) { _ in FeedbackSettings.applyShakeToEdit() }
                .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardDidShowNotification)) { _ in FeedbackSettings.applyShakeToEdit() }
                .onReceive(NotificationCenter.default.publisher(for: .deviceDidShake)) { _ in
                    if !accounts.onboarding.isRunning { feedback.shake() }
                }
                .task { await accounts.session.restore() }
                // The poets' pictures: the list is asked for at launch and each time the app comes back to the front.
                .onChange(of: scenePhase, initial: true) { _, phase in
                    if phase == .active { Task { await accounts.pictures.refreshList() } }
                    if phase == .active { Task { await pushRegistration.refresh() } }
                }
                .task(id: "\(accounts.session.user?.id ?? "")|\(accounts.session.user?.username ?? "")") { await pushRegistration.refresh() }
                #if DEBUG
                .task {
                    if let feedbackOpen { await feedback.debugOpen(feedbackOpen) }
                }
                #endif
        }
    }

    @ViewBuilder private var content: some View {
        #if DEBUG
        if showsStickers {
            StickerSheet()
        } else {
            main.debugShakeHook()
        }
        #else
        main
        #endif
    }

    /// Onboarding on the first launch, then the tabs.
    @ViewBuilder private var main: some View {
        if accounts.onboarding.isRunning {
            OnboardingFlow()
        } else {
            RootView(model: model)
        }
    }
}
