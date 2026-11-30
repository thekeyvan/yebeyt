import SwiftUI

/// The player of the fal's whole-ghazal view: a dark bar with the play or pause button, «خوانش · از بیتِ فالت» and how far
/// the recitation has gone (by couplets). It is only drawn when the ghazal has a recitation.
struct FalListenBar: View {
    let player: RecitationPlayer
    let count: Int
    let toggle: () -> Void

    private var progress: Double {
        guard count > 0, let active = player.activeCouplet, player.state != .idle else { return 0 }
        return Double(active + 1) / Double(count)
    }

    var body: some View {
        HStack(spacing: 12) {
            Button(action: toggle) {
                Group {
                    if player.isPlaying {
                        HStack(spacing: 3) {
                            RoundedRectangle(cornerRadius: 2).frame(width: 4, height: 15)
                            RoundedRectangle(cornerRadius: 2).frame(width: 4, height: 15)
                        }
                    } else {
                        PlayIcon().fill(Tokens.Colors.ink).frame(width: 16, height: 16)
                    }
                }
                .foregroundStyle(Tokens.Colors.ink)
                .frame(width: 40, height: 40)
                .background(Circle().fill(.white))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(player.isPlaying ? "مکث" : "پخش خوانش")
            .accessibilityIdentifier("falListenToggle")
            VStack(alignment: .leading, spacing: 5) {
                Text(player.state == .idle ? "بشنو · از بیتِ فالت" : "خوانش · از بیتِ فالت").font(.ui(12, weight: .bold, scaled: false))
                Capsule().fill(Color.white.opacity(0.25)).frame(height: 4)
                    .overlay(alignment: .leading) { GeometryReader { Capsule().fill(Tokens.Colors.amber).frame(width: $0.size.width * progress) } }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 14).padding(.vertical, 10)
        .background(RoundedRectangle(cornerRadius: 22).fill(Tokens.Colors.ink).shadow(color: Tokens.Colors.ink.opacity(0.3), radius: 9, y: 6))
        .accessibilityElement(children: .contain)
    }
}
