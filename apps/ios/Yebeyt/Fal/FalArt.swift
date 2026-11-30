import SwiftUI

/// The night of the fal's first screens: deep lapis with light dots (`FalIntro`, `FalOpening`, and the share card).
enum FalPalette {
    static let night = Color(hex: 0x1C20B8)
    static let nightDots = Color.white.opacity(0.16)
    static let amberTint = Color(hex: 0xFFF4D6)
    static let nabatStick = Color(hex: 0xB9803A)
    static let nabatBits = [0xFFD36B, 0xF7B731, 0xFFE49A, 0xE89B0B, 0xFFC94A].map { Color(hex: UInt32($0)) }
}

extension View {
    /// The night paper behind the view, over the whole screen.
    func nightPaper() -> some View {
        background { DottedPaper(paper: FalPalette.night, dot: FalPalette.nightDots).ignoresSafeArea() }
    }
}

/// شاخ نبات: a stick of saffron rock candy on a white sticker, the fal's own picture (`nabat()` of emptyart.py). Its
/// pieces are placed by a fixed little generator, so the stick looks the same every time.
struct NabatSticker: View {
    var height: CGFloat = 120

    private struct Bit: Identifiable {
        let id: Int
        let x: CGFloat, y: CGFloat, size: CGFloat, turn: Double
        let color: Color
    }

    private var bits: [Bit] {
        var seed: UInt64 = 7
        func next(_ range: ClosedRange<Int>) -> Int {
            seed = seed &* 6364136223846793005 &+ 1442695040888963407
            return range.lowerBound + Int((seed >> 33) % UInt64(range.count))
        }
        var result: [Bit] = []
        var y = 16
        while y < Int(height) - 30 {
            for _ in 0..<3 {
                let size = next(11...19)
                result.append(Bit(
                    id: result.count, x: CGFloat(next(9...(37 - size / 2))), y: CGFloat(y + next(-4...4)), size: CGFloat(size),
                    turn: Double(next(20...70)), color: FalPalette.nabatBits[next(0...(FalPalette.nabatBits.count - 1))]
                ))
            }
            y += 11
        }
        return result
    }

    var body: some View {
        ZStack(alignment: .topLeading) {
            RoundedRectangle(cornerRadius: 26).fill(Tokens.Colors.white).stickerShadow(ArtShadow.resting)
            RoundedRectangle(cornerRadius: 3).fill(FalPalette.nabatStick).frame(width: 5, height: height - 10).offset(x: 25, y: 5)
            ForEach(bits) { bit in
                RoundedRectangle(cornerRadius: 3).fill(bit.color)
                    .overlay(RoundedRectangle(cornerRadius: 3).strokeBorder(Color.white.opacity(0.45), lineWidth: 1))
                    .frame(width: bit.size, height: bit.size)
                    .rotationEffect(.degrees(bit.turn))
                    .offset(x: bit.x, y: bit.y)
            }
        }
        .frame(width: 56, height: height, alignment: .topLeading)
        .accessibilityHidden(true)
    }
}

/// The closed divan: a lapis book with a white label and its magenta ribbon (`ghazal_book()` of emptyart.py).
struct ClosedDivan: View {
    var width: CGFloat = 96
    var height: CGFloat = 120

    var body: some View {
        UnevenRoundedRectangle(topLeadingRadius: 10, bottomLeadingRadius: 10, bottomTrailingRadius: 18, topTrailingRadius: 18)
            .fill(Tokens.Colors.lapis)
            .overlay(UnevenRoundedRectangle(topLeadingRadius: 10, bottomLeadingRadius: 10, bottomTrailingRadius: 18, topTrailingRadius: 18).strokeBorder(Tokens.Colors.white, lineWidth: 5))
            .overlay {
                VStack(spacing: max(3, height / 30)) {
                    Text("دیوان").font(.title(max(12, width / 6), scaled: false)).foregroundStyle(Tokens.Colors.lapis).padding(.top, 3)
                    HStack(spacing: 3) {
                        Capsule().fill(Tokens.Colors.lapis).frame(width: width / 8, height: 3)
                        Capsule().fill(Tokens.Colors.lapis.opacity(0.5)).frame(width: width / 8, height: 3)
                    }
                }
                .padding(EdgeInsets(top: height / 24, leading: width / 9, bottom: height / 30, trailing: width / 9))
                .background(RoundedRectangle(cornerRadius: 10).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.18), radius: 2, y: 2))
            }
            .overlay(alignment: .bottomLeading) {
                Ribbon().fill(Tokens.Colors.magenta).frame(width: 12, height: 26).offset(x: width / 3, y: 18)
            }
            .frame(width: width, height: height)
            .stickerShadow(ArtShadow.resting)
            .accessibilityHidden(true)
    }
}

private struct Ribbon: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: 0, y: 0))
        path.addLine(to: CGPoint(x: rect.maxX, y: 0))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.midX, y: rect.maxY * 0.75))
        path.addLine(to: CGPoint(x: 0, y: rect.maxY))
        path.closeSubpath()
        return path
    }
}

/// The scene of `FalIntro`: the closed divan, the شاخ نبات, Hafez's picture and three sparkles.
struct FalIntroArt: View {
    @Environment(Library.self) private var library

    var body: some View {
        EmptyArt(height: 230) {
            ClosedDivan(width: 132, height: 168).artPlaced(84, 34, rotate: -5)
            NabatSticker(height: 150).artPlaced(196, 22, rotate: 16)
            if let hafez = library.poet(slug: "hafez") { PoetCircle(poet: hafez, size: 70, border: 5).artPlaced(54, 150, rotate: -8) }
            ArtSparkle(color: Tokens.Colors.amber, size: 20).artPlaced(40, 40)
            ArtSparkle(color: .white, size: 16).artPlaced(262, 176)
            ArtSparkle(color: Tokens.Colors.magenta, size: 14).artPlaced(30, 120)
        }
    }
}

/// The scene of `FalOpening`: five pages that fan out wider as the ring fills, with two words of the couplet.
struct FalOpeningArt: View {
    /// How full the ring is, 0 to 1; without it (Reduce Motion) the pages stay as they are.
    var spread: Double

    var body: some View {
        EmptyArt(height: 230) {
            ForEach(0..<5, id: \.self) { index in
                ArtTile(width: 90, height: 120, fill: Tokens.Colors.white, radius: 10, border: 4) {
                    VStack(spacing: 7) {
                        ForEach(0..<5, id: \.self) { _ in Capsule().fill(Tokens.Colors.ring).frame(height: 4) }
                    }
                    .frame(width: 56)
                }
                .artPlaced(80 + CGFloat(index) * 14, 40 + CGFloat(abs(index - 2)) * 6, rotate: Double(index - 2) * (12 + 14 * spread))
                .zIndex(Double(index))
            }
            ArtWord(text: "غم مخور", fill: Tokens.Colors.amber, color: Tokens.Colors.ink, size: 20, shadow: ArtShadow.lifted).artPlaced(40, 150, rotate: -10).zIndex(9)
            ArtWord(text: "یوسف", fill: Tokens.Colors.white, color: Tokens.Colors.ink, size: 18, shadow: ArtShadow.lifted).artPlaced(214, 14, rotate: 12).zIndex(9)
            ArtSparkle(color: Tokens.Colors.amber, size: 22).artPlaced(30, 40)
            ArtSparkle(color: .white, size: 18).artPlaced(260, 120)
            ArtSparkle(color: Tokens.Colors.magenta, size: 16).artPlaced(150, 186)
        }
    }
}

extension EmptyPictures {
    /// No fal yet: a شاخ نبات between two empty places (`art_nabat_small()` of emptyart.py).
    @MainActor static func falHistory() -> some View {
        EmptyArt(height: 200) {
            ArtSlot(width: 70, height: 46, radius: 12).artPlaced(40, 70)
            ArtSlot(width: 60, height: 46, radius: 12).artPlaced(200, 100)
            NabatSticker(height: 150).artPlaced(128, 20, rotate: 14).zIndex(2)
            ArtSparkle(color: Tokens.Colors.amber, size: 18).artPlaced(60, 30)
            ArtSparkle(color: Tokens.Colors.magenta, size: 18).artPlaced(230, 50)
        }
    }
}
