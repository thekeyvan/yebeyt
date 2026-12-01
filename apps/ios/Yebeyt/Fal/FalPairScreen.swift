import SwiftUI

/// `FalPair`: both of us hold. The two rings are drawn from `FalPairHold` (mine follows my finger, theirs comes over the
/// socket), and the ring at the bottom is the one to press. The game is made here when the screen was opened with a friend
/// (the invitation goes to their chat), or read when it exists. Letting go resets both; the server says when the divan
/// opens, and then `opened` is told the ghazal.
struct FalPairScreen: View {
    @Environment(AppModel.self) private var app
    @Environment(AvatarStore.self) private var avatar
    @Environment(FriendGames.self) private var games
    @Environment(\.scenePhase) private var scenePhase
    let start: FalPairStart
    let close: () -> Void
    /// Both held: the ghazal, and the friend it was taken with.
    let opened: (String, PersonShort) -> Void
    @State private var gameID: String?
    @State private var failure: String?
    @State private var attempt = 0

    init(start: FalPairStart, close: @escaping () -> Void, opened: @escaping (String, PersonShort) -> Void) {
        self.start = start
        self.close = close
        self.opened = opened
        _gameID = State(initialValue: start.gameID)
    }

    private var game: FriendGame? { gameID.flatMap { games.game($0) } }
    private var state: FalPairHold { gameID.map { games.fal($0) } ?? FalPairHold() }
    /// The other player: the game's (an invitation I joined), else the friend it was made for.
    private var other: PersonShort {
        if let me = games.me, let player = game?.other(than: me) { return PersonShort(username: player.username, displayName: player.displayName, avatar: player.avatar) }
        return start.friend ?? PersonShort(username: "", displayName: "دوستت", avatar: nil)
    }
    /// Both are in: the rings work. Before that the server ignores a finger.
    private var isPlaying: Bool { game?.status == .active }

    private var myProgress: Double {
        #if DEBUG
        if let preview = app.falHoldPreview { return preview }
        #endif
        return state.mine.progress
    }

    private var theirProgress: Double {
        #if DEBUG
        if app.falHoldPreview != nil { return 1 }
        #endif
        return state.theirs.progress
    }

    private var theirLine: String {
        #if DEBUG
        if app.falHoldPreview != nil { return "نگه داشته، منتظر توئه" }
        #endif
        return isPlaying ? state.theirLine : "هنوز نیومده"
    }

    var body: some View {
        Group {
            if let failure {
                failed(failure)
            } else if gameID == nil {
                GameLoadingView()
            } else {
                content
            }
        }
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .nightPaper()
        .task(id: attempt) { await prepare() }
        .task(id: state.path) {
            guard let path = state.path else { return }
            try? await Task.sleep(for: .milliseconds(700))  // the full rings and the success tap are seen
            guard !Task.isCancelled else { return }
            opened(path, other)
        }
        .task(id: games.fal(gameID ?? "").isActive) {
            guard let gameID else { return }
            while games.fal(gameID).isActive, !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(16))
                games.advanceFal(gameID)
            }
        }
        .falHaptics(pulse: state.pulse)
        .onChange(of: scenePhase) { _, phase in if phase != .active { games.appLeftFront() } }
        .onDisappear {
            if let gameID, games.fal(gameID).fingerDown { games.holdFal(gameID, holding: false) }  // a finger left down would keep the other ring full
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("falPair")
    }

    /// Makes the game for the friend, or reads the one that exists.
    private func prepare() async {
        failure = nil
        if let id = gameID {
            await games.load(id)
            if games.game(id) == nil { failure = "این فال پیدا نشد یا تموم شده" }
            return
        }
        do {
            gameID = try await games.createFal(with: start.friend?.username).id
        } catch let error as APIError {
            failure = PlayCopy.gameError(error)
        } catch {
            failure = APIError.badResponse.persianMessage
        }
    }

    private func failed(_ line: String) -> some View {
        VStack(spacing: 16) {
            FalBar(title: PlayCopy.falWith(other.name), dark: true, close: close).padding(.top, 8)
            Spacer()
            Text(line).font(.ui(15)).multilineTextAlignment(.center).padding(.horizontal, 30).accessibilityIdentifier("falPairFailure")
            Button("دوباره") { attempt += 1 }.buttonStyle(.plain).font(.ui(15, weight: .bold)).padding(.horizontal, 20).frame(height: 44)
                .background(Capsule().fill(Color.white.opacity(0.14)))
            Spacer()
        }
    }

    private var content: some View {
        VStack(spacing: 16) {
            FalBar(title: PlayCopy.falWith(other.name), subtitle: isPlaying ? "هر دو با هم نگه دارید" : PlayCopy.waiting(for: other.username.isEmpty ? "" : other.name), dark: true, close: close)
                .padding(.top, 8)
            art
            HStack(alignment: .top) {
                Spacer(minLength: 0)
                holder(other.avatar, name: other.name, progress: theirProgress, line: theirLine, id: "falTheirs")
                Spacer(minLength: 0)
                holder(avatar.parts, name: "تو", progress: myProgress, line: state.myLine(other: other.name), id: "falMine")
                Spacer(minLength: 0)
            }
            .padding(.top, 6)
            Text("نیتتون رو یکی کنید. اگه یکی‌تون ول کنه،\nاز اول شروع می‌شه.")
                .font(.ui(14)).lineSpacing(6).multilineTextAlignment(.center).foregroundStyle(Color.white.opacity(0.82))
            Spacer(minLength: 0)
            ring
        }
        .padding(.bottom, 34)
    }

    private var art: some View {
        EmptyArt(height: 200) {
            ClosedDivan(width: 132, height: 168).artPlaced(84, 10, rotate: -4)
            NabatSticker(height: 120).artPlaced(206, 40, rotate: 16).zIndex(2)
            ArtSparkle(color: Tokens.Colors.amber, size: 20).artPlaced(40, 40)
            ArtSparkle(color: .white, size: 16).artPlaced(250, 170)
        }
        .accessibilityHidden(true)
    }

    /// A face inside its own ring, with the name and what the person is doing under it.
    private func holder(_ parts: AvatarParts?, name: String, progress: Double, line: String, id: String) -> some View {
        VStack(spacing: 8) {
            ZStack {
                Circle().stroke(Color.white.opacity(0.18), lineWidth: 8).padding(4)
                Circle().trim(from: 0, to: progress)
                    .stroke(Tokens.Colors.amber, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .padding(4)
                Face(parts: parts, size: 80, border: 4)
            }
            .frame(width: 108, height: 108)
            Text(name).font(.ui(15, weight: .bold))
            Text(line).font(.ui(12)).foregroundStyle(Color.white.opacity(0.75))
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(name)، \(line)")
        .accessibilityValue(PersianDigits.string(Int((progress * 100).rounded())) + "٪")
        .accessibilityIdentifier(id)
    }

    private var ring: some View {
        FalRing(progress: myProgress)
            .opacity(isPlaying ? 1 : 0.5)
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { _ in
                        if isPlaying, let gameID, !games.fal(gameID).fingerDown { games.holdFal(gameID, holding: true) }
                    }
                    .onEnded { _ in
                        if let gameID { games.holdFal(gameID, holding: false) }
                    }
            )
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("نگه دار")
            .accessibilityHint("هم‌زمان با \(other.name) انگشتت رو نگه دار")
            .accessibilityAddTraits([.isButton, .allowsDirectInteraction])
            .accessibilityIdentifier("falPairRing")
    }
}
