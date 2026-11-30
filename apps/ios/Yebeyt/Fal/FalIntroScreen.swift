import SwiftUI

/// `FalIntro` and `FalOpening`: night, the closed divan, the old words to Hafez and the ring. Holding the ring for two
/// seconds opens the divan (the scene turns its pages while it fills); letting go early drains it and the intro comes
/// back. «با یه دوست فال بگیر» under the ring goes on to `FalFriend`.
struct FalIntroScreen: View {
    @Environment(AppModel.self) private var app
    @Environment(Library.self) private var library
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var hold = FalHold()
    let close: () -> Void
    let showHistory: () -> Void
    let withFriend: () -> Void
    /// A ghazal was drawn: its path.
    let opened: (String) -> Void

    private var shownProgress: Double {
        #if DEBUG
        if let preview = app.falHoldPreview { return preview }
        #endif
        return hold.progress
    }
    private var opening: Bool { shownProgress > 0 || hold.isActive }

    var body: some View {
        VStack(spacing: 16) {
            FalBar(title: "فال حافظ", subtitle: opening ? "داره باز می‌شه" : "نیت کن، بعد نگه دار", dark: true, close: close) {
                FalRoundButton(label: "فال‌های من", id: "falHistory", dark: true, action: showHistory) {
                    LineIcon(shape: SVGShape(d: ArtIcon.clock), size: 20, lineWidth: 2.2, fill: nil)
                }
            }
            if opening { openingContent } else { introContent }
            Spacer(minLength: 0)
            ring
        }
        .foregroundStyle(.white)
        .padding(.top, 8)
        .padding(.bottom, 34)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .nightPaper()
        .falHaptics(pulse: hold.pulse)
        // A frame at a time only while a finger is down or the ring drains.
        .task(id: hold.isActive) {
            while hold.isActive, !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(16))
                hold.advance(to: .now)
            }
        }
        .task(id: hold.isDone) {
            guard hold.isDone else { return }
            await draw()
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("falIntro")
    }

    private var introContent: some View {
        VStack(spacing: 16) {
            FalIntroArt().padding(.top, 4)
            Text("ای حافظ شیرازی، تو محرم هر رازی.\nبه شاخ نباتت قسم، هر چی صلاحه\nبرام آشکار کن.")
                .font(.poem(17)).lineSpacing(8).multilineTextAlignment(.center)
                .padding(.horizontal, 16).padding(.vertical, 14)
                .frame(maxWidth: .infinity)
                .background(RoundedRectangle(cornerRadius: 22).fill(Color.white.opacity(0.1)))
                .overlay(RoundedRectangle(cornerRadius: 22).strokeBorder(Color.white.opacity(0.28), style: StrokeStyle(lineWidth: 2, dash: [6, 4])))
                .padding(.horizontal, 22)
                .accessibilityIdentifier("falWish")
            Text("یه لحظه چشماتو ببند و نیت کن.\nبعد انگشتت رو روی دکمه نگه دار.")
                .font(.ui(14)).lineSpacing(6).multilineTextAlignment(.center).foregroundStyle(Color.white.opacity(0.82))
        }
    }

    private var openingContent: some View {
        VStack(spacing: 16) {
            FalOpeningArt(spread: reduceMotion ? 0 : shownProgress).padding(.top, 30)
            Text("ول نکن…").font(.title(26)).padding(.top, 10)
            Text("ورق‌ها دارن می‌چرخن. هر چی بیشتر نگه داری،\nگوشی آروم‌تر می‌لرزه، تا دیوان باز شه.")
                .font(.ui(14)).lineSpacing(6).multilineTextAlignment(.center).foregroundStyle(Color.white.opacity(0.82))
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("falOpening")
    }

    private var ring: some View {
        VStack(spacing: 14) {
            FalRing(progress: shownProgress)
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .onChanged { _ in if !hold.isHolding, !hold.isDone { hold.press(at: .now) } }
                        .onEnded { _ in hold.release(at: .now) }
                )
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("نگه دار")
                .accessibilityHint("برای باز شدن دیوان، دو ثانیه انگشتت رو نگه دار")
                .accessibilityAddTraits([.isButton, .allowsDirectInteraction])
                .accessibilityAction(named: "باز کن") { hold.finish() }
                .accessibilityIdentifier("falRing")
            if opening {
                Text("زودتر ول کنی، از اول شروع می‌شه.").font(.ui(12)).foregroundStyle(Color.white.opacity(0.6))
            } else {
                friendButton
            }
        }
    }

    private var friendButton: some View {
        Button(action: withFriend) {
            HStack(spacing: 8) {
                LineIcon(shape: SVGShape(d: ArtIcon.users), size: 18, lineWidth: 2.2, fill: nil)
                Text("با یه دوست فال بگیر").font(.ui(14, weight: .bold))
            }
            .padding(.horizontal, 16).frame(height: 40)
            .background(Capsule().fill(Color.white.opacity(0.14)))
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("falWithFriend")
    }

    /// The ring is full: a ghazal is drawn from the 495 of Hafez's main section, which are bundled, so no network is asked.
    private func draw() async {
        let poems = await FalGhazal.ghazals(in: library)
        #if DEBUG
        let fixed = app.falPoem
        #else
        let fixed: Int? = nil
        #endif
        guard let poem = FalGhazal.pick(from: poems, fixed: fixed) else {
            hold.reset()  // no ghazals (the data is not there): the ring starts over
            return
        }
        opened(poem.path)
    }
}
