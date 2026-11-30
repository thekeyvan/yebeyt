import SwiftUI

/// The pieces the game screens share (JigsawE, PlayDaily, JigsawResult, ChallengeSend).

/// The round white close button at the start of a game's header: 44pt, an ×. With `asking` (a round that has started, see
/// `LeaveGame`) it asks first and leaves only on «برو بیرون».
struct GameCloseButton: View {
    var asking = false
    let action: () -> Void
    @Environment(AppModel.self) private var app
    @State private var confirming = false

    var body: some View {
        RoundButton(label: "بستن", action: { if asking { confirming = true } else { action() } }) {
            LineIcon(shape: CloseIcon(), size: 18, lineWidth: 2.6, fill: nil).foregroundStyle(Tokens.Colors.ink)
        }
        .accessibilityIdentifier("gameClose")
        // The app knows whether a round has started (the reader asks before starting another game) and whether the clock waits.
        .onChange(of: asking, initial: true) { _, now in app.gameAsksBeforeLeaving = now }
        .onChange(of: confirming) { _, now in app.leaveQuestionOpen = now }
        // Only a button that set a flag takes it back: the loading screen's button leaves after the round's own has come.
        .onDisappear {
            if asking { app.gameAsksBeforeLeaving = false }
            if confirming { app.leaveQuestionOpen = false }
        }
        .sheet(isPresented: $confirming) {
            ConfirmSheet(
                title: LeaveGame.title, message: LeaveGame.message, confirm: LeaveGame.leave, cancel: LeaveGame.stay,
                prefix: "leaveGame", isPresented: $confirming, action: action
            )
        }
    }
}

/// «بچسبون!» and «بیت بعدی»: a big lapis button with a white border.
struct GameBigButtonStyle: ButtonStyle {
    var height: CGFloat = 60
    var border: CGFloat = 5
    var fontSize: CGFloat = 25
    var shadow = Tokens.Sticker.Shadow.card
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.title(fontSize))
            .foregroundStyle(Tokens.Colors.white)
            .padding(.top, 4)
            .frame(maxWidth: .infinity, minHeight: height - 2 * border, maxHeight: height - 2 * border)
            .sticker(fill: Tokens.Colors.lapis, radius: 20, border: border, shadow: shadow)
            .opacity(isEnabled ? (configuration.isPressed ? 0.85 : 1) : 0.45)
            .pressSquish(configuration.isPressed)
    }
}

/// The 58pt round button beside it: the bulb (amber) or shuffle (white).
struct GameRoundButton<Content: View>: View {
    let label: String
    var fill = Tokens.Colors.white
    var bordered = false
    let action: () -> Void
    @ViewBuilder let content: Content
    @Environment(\.isEnabled) private var isEnabled

    var body: some View {
        Button(action: action) {
            content
                .frame(width: 58, height: 58)
                .background {
                    Circle().fill(bordered ? Tokens.Colors.white : fill).shadow(color: Tokens.Colors.ink.opacity(0.2), radius: 4, x: 0, y: 3)
                    if bordered { Circle().fill(fill).padding(4) }
                }
                .opacity(isEnabled ? 1 : 0.45)
        }
        .buttonStyle(.press)
        .accessibilityLabel(label)
    }
}

/// The bulb: its icon and, under it, a small label («یه حرف», «−۲۰»).
struct BulbIcon: View {
    let caption: String

    var body: some View {
        VStack(spacing: 1) {
            LineIcon(shape: SVGShape(d: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"), size: 21, lineWidth: 2.3, fill: nil)
            Text(caption).font(.ui(10, weight: .bold, scaled: false))
        }
        .foregroundStyle(Tokens.Colors.ink)
    }
}

/// The white capsule with the clock and the time left («۰:۱۲»).
struct TimerCapsule: View {
    let text: String

    var body: some View {
        HStack(spacing: 4) {
            LineIcon(shape: SVGShape(d: "M4 13a8 8 0 1 0 16 0a8 8 0 1 0-16 0zM12 9v4l2.5 2M9.5 2.5h5"), size: 15, lineWidth: 2.4, fill: nil)
            Text(text).font(.ui(15, weight: .bold))
        }
        .foregroundStyle(Tokens.Colors.ink)
        .padding(.horizontal, 11).padding(.vertical, 6)
        .background(Capsule().fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.14), radius: 4, x: 0, y: 2))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("زمان")
        .accessibilityValue(text)
        .accessibilityIdentifier("timer")
    }
}

/// What a game shows while it gets ready (a round that waits for Ganjoor or the bundled poems): the close button and a spinner.
struct GameLoadingView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        VStack {
            HStack {
                GameCloseButton { app.closeGame() }
                Spacer()
            }
            .padding(.horizontal, 18).padding(.top, 8)
            Spacer()
            ProgressView().tint(Tokens.Colors.lapis)
            Spacer()
        }
    }
}

/// What a game shows when it can't start or has nothing to show: the close button (and, with `game`, its sticker and name
/// as the board's header has them) and an empty state with its way out.
struct GameEmptyView<Picture: View, Extra: View>: View {
    var game: GameKind?
    let title: String
    let message: String
    var action: EmptyAction?
    var link: EmptyAction?
    var chips: EmptyChips?
    @ViewBuilder var picture: Picture
    @ViewBuilder var extra: Extra
    @Environment(AppModel.self) private var app

    var body: some View {
        VStack {
            HStack(spacing: 12) {
                GameCloseButton { app.closeGame() }
                if let game {
                    Spacer(minLength: 0)
                    HStack(spacing: 8) {
                        GameIcon(kind: game, size: 34)
                        Text(game.name).font(.title(22)).foregroundStyle(Tokens.Colors.ink).padding(.top, 3).accessibilityAddTraits(.isHeader)
                    }
                    Spacer(minLength: 0)
                    Color.clear.frame(width: 44, height: 44)
                } else {
                    Spacer()
                }
            }
            .padding(.horizontal, 18).padding(.top, 8)
            Spacer()
            EmptyState(title: title, message: message, action: action, link: link, chips: chips, picture: { picture }, extra: { extra })
            Spacer()
        }
    }
}

extension GameEmptyView where Extra == EmptyView {
    init(
        game: GameKind? = nil, title: String, message: String, action: EmptyAction? = nil, link: EmptyAction? = nil, chips: EmptyChips? = nil,
        @ViewBuilder picture: () -> Picture
    ) {
        self.init(game: game, title: title, message: message, action: action, link: link, chips: chips, picture: picture) { EmptyView() }
    }
}

extension GameEmptyView where Picture == EmptyView, Extra == EmptyView {
    init(game: GameKind? = nil, title: String, message: String, action: EmptyAction? = nil, link: EmptyAction? = nil, chips: EmptyChips? = nil) {
        self.init(game: game, title: title, message: message, action: action, link: link, chips: chips) { EmptyView() }
    }
}

/// The amber score sticker: «+۳۶۰».
struct ScoreSticker: View {
    let points: Int

    var body: some View {
        Text("+\(PersianDigits.string(points))")
            .font(.title(22))
            .foregroundStyle(Tokens.Colors.ink)
            .padding(.horizontal, 13)
            .padding(.top, 6)
            .padding(.vertical, 3)
            .sticker(fill: Tokens.Colors.amber, radius: Tokens.Sticker.Radius.pill, border: 4, shadow: ShadowToken(y: 3, blur: 8, opacity: 0.22))
            .contentTransition(.numericText())
            .popOn(points)
            .animation(Motion.bouncy, value: points)
    }
}

/// A peeled corner at the bottom edge of a big card, as on JigsawE: one per screen.
struct PeeledCorner: View {
    var body: some View {
        Rectangle()
            .fill(LinearGradient(
                stops: [.init(color: Tokens.Colors.paper, location: 0), .init(color: Tokens.Colors.paper, location: 0.5), .init(color: Tokens.Colors.ring, location: 0.5), .init(color: Tokens.Colors.white, location: 0.9)],
                startPoint: UnitPoint(x: 0, y: 1), endPoint: UnitPoint(x: 1, y: 0)
            ))
            .frame(width: 26, height: 26)
            .clipShape(UnevenRoundedRectangle(bottomTrailingRadius: 26))  // trailing is the physical left in right-to-left
            .shadow(color: Tokens.Colors.ink.opacity(0.12), radius: 2, x: 2, y: -2)
            .accessibilityHidden(true)
    }
}
