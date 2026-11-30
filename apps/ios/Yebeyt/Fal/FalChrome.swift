import SwiftUI

/// The header of every fal screen: the round close button first (at the right), the title with its line under it, and
/// the round button at the left (past fals, share) or nothing.
struct FalBar<Trailing: View>: View {
    let title: String
    var subtitle: String?
    var dark = false
    let close: () -> Void
    @ViewBuilder var trailing: Trailing

    var body: some View {
        HStack(spacing: 10) {
            FalRoundButton(label: "بستن", id: "falClose", dark: dark, action: close) {
                LineIcon(shape: CloseIcon(), size: 18, lineWidth: 2.6, fill: nil)
            }
            VStack(spacing: 0) {
                Text(title).font(.title(20)).lineLimit(1).accessibilityAddTraits(.isHeader)
                if let subtitle { Text(subtitle).font(.ui(12)).foregroundStyle(dark ? Color.white.opacity(0.7) : Tokens.Colors.muted) }
            }
            .foregroundStyle(dark ? Color.white : Tokens.Colors.ink)
            .frame(maxWidth: .infinity)
            if Trailing.self == EmptyView.self { Color.clear.frame(width: 44, height: 44) } else { trailing }
        }
        .padding(.horizontal, 20)
    }
}

extension FalBar where Trailing == EmptyView {
    init(title: String, subtitle: String? = nil, dark: Bool = false, close: @escaping () -> Void) {
        self.init(title: title, subtitle: subtitle, dark: dark, close: close) { EmptyView() }
    }
}

extension View {
    /// The haptic that goes with a ring (`FalHold.pulse`): 1 light (the press), 2 medium (half way), 3 the success.
    func falHaptics(pulse: Int) -> some View {
        sensoryFeedback(trigger: pulse) { _, new in
            switch new {
            case 1: .impact(weight: .light)
            case 2: .impact(weight: .medium)
            case 3: .success
            default: nil
            }
        }
    }
}

/// A 44pt round button of the fal's header: white on paper, a light veil on the night.
struct FalRoundButton<Content: View>: View {
    let label: String
    let id: String
    var dark = false
    let action: () -> Void
    @ViewBuilder let content: Content

    var body: some View {
        Button(action: action) {
            content
                .foregroundStyle(dark ? Color.white : Tokens.Colors.ink)
                .frame(width: 44, height: 44)
                .background(Circle().fill(dark ? Color.white.opacity(0.14) : Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(dark ? 0 : 0.16), radius: 4, y: 2))
        }
        .buttonStyle(.press)
        .accessibilityLabel(label)
        .accessibilityIdentifier(id)
    }
}

/// The hold ring of `FalIntro` and `FalOpening`: a track, an amber arc that grows with `progress`, and the white button
/// in the middle («نگه دار», or the percent with «نگه دار» under it once it is filling).
struct FalRing: View {
    let progress: Double
    var size: CGFloat = 132

    var body: some View {
        let unit = size / 132
        ZStack {
            Circle().stroke(Color.white.opacity(0.18), lineWidth: 9 * unit).padding(4.5 * unit)
            Circle().trim(from: 0, to: progress)
                .stroke(Tokens.Colors.amber, style: StrokeStyle(lineWidth: 9 * unit, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .padding(4.5 * unit)
            VStack(spacing: 0) {
                Text(progress > 0 ? "\(PersianDigits.string(Int((progress * 100).rounded())))٪" : "نگه دار")
                    .font(.title(21, scaled: false)).padding(.top, 4)
                if progress > 0 { Text("نگه دار").font(.ui(11, scaled: false)).foregroundStyle(Tokens.Colors.muted) }
            }
            .foregroundStyle(FalPalette.night)
            .frame(width: 96 * unit, height: 96 * unit)
            .background(Circle().fill(Tokens.Colors.white).shadow(color: .black.opacity(0.3), radius: 11, y: 8))
        }
        .frame(width: size, height: size)
        .contentShape(Circle())
    }
}
