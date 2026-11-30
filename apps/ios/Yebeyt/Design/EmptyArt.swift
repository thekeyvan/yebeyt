import SwiftUI

/// The pictures of the empty screens, drawn from the sticker pieces of design/canvas/emptyart.py: an empty slot (dashed),
/// discs, tiles, words, sparkles. Pieces are placed from the top left of a 300-wide box (x to the right, y down, rotation
/// in degrees), whatever the layout direction. Never images.
struct EmptyArt<Pieces: View>: View {
    var height: CGFloat = 200
    @ViewBuilder var pieces: Pieces

    var body: some View {
        ZStack(alignment: .topLeading) { pieces }
            .frame(width: 300, height: height, alignment: .topLeading)
            .environment(\.layoutDirection, .leftToRight)
            .accessibilityHidden(true)
    }
}

extension View {
    /// Puts a piece of an `EmptyArt` at (x, y) from the box's top left, turned `rotate` degrees.
    func artPlaced(_ x: CGFloat, _ y: CGFloat, rotate: Double = 0) -> some View {
        rotationEffect(.degrees(rotate)).offset(x: x, y: y)
    }
}

/// SVG paths (24-unit boxes) of the icons the pictures use.
enum ArtIcon {
    static let search = "M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 0 1 13 0zM16 16l4.5 4.5"
    static let cloudOff = "M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18zM3 3l18 18"
    static let book = "M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13"
    static let refresh = "M20 11a8 8 0 1 0-2.3 5.7M20 4.5V11h-6.5"
    static let sparkle = "M12 3v5M12 16v5M3 12h5M16 12h5"
}

/// A line icon of the pictures: an SVG path drawn with a round stroke of `width` units (of 24).
struct ArtGlyph: View {
    let path: String
    var size: CGFloat = 26
    var color: Color = Tokens.Colors.white
    var width: CGFloat = 2.4

    var body: some View {
        LineIcon(shape: SVGShape(d: path), size: size, lineWidth: width, fill: nil).foregroundStyle(color)
    }
}

enum ArtShadow {
    static let resting = ShadowToken(y: 3, blur: 10, opacity: 0.18)
    static let lifted = ShadowToken(y: 12, blur: 20, opacity: 0.26)
}

/// An empty place on the sticker sheet: where a sticker will go.
struct ArtSlot: View {
    let width: CGFloat
    let height: CGFloat
    var radius: CGFloat = 14
    var text: String?

    var body: some View {
        RoundedRectangle(cornerRadius: radius)
            .strokeBorder(Color(hex: 0xC9C5D3), style: StrokeStyle(lineWidth: 3, dash: [6, 4]))
            .frame(width: width, height: height)
            .overlay {
                if let text { Text(text).font(.title(max(14, height / 2), scaled: false)).foregroundStyle(Color(hex: 0xC9C5D3)).padding(.top, 3) }
            }
    }
}

/// A sticker disc with a white border.
struct ArtDisc<Inner: View>: View {
    let size: CGFloat
    let fill: Color
    var border: CGFloat = 4
    var shadow = ArtShadow.resting
    @ViewBuilder var inner: Inner

    var body: some View {
        Circle().fill(Tokens.Colors.white)
            .overlay { Circle().fill(fill).padding(border) }
            .overlay { inner }
            .frame(width: size, height: size)
            .stickerShadow(shadow)
    }
}

/// A sticker tile (rounded rectangle) with a white border.
struct ArtTile<Inner: View>: View {
    let width: CGFloat
    let height: CGFloat
    let fill: Color
    var radius: CGFloat = 16
    var border: CGFloat = 4
    var shadow = ArtShadow.resting
    @ViewBuilder var inner: Inner

    var body: some View {
        RoundedRectangle(cornerRadius: radius).fill(Tokens.Colors.white)
            .overlay { RoundedRectangle(cornerRadius: max(radius - border, 0)).fill(fill).padding(border) }
            .overlay { inner }
            .frame(width: width, height: height)
            .stickerShadow(shadow)
    }
}

/// A word sticker (Parastoo on a coloured chip).
struct ArtWord: View {
    let text: String
    var fill: Color = Tokens.Colors.lapis
    var color: Color = Tokens.Colors.white
    var size: CGFloat = 20
    var shadow = ArtShadow.resting

    var body: some View {
        Text(text).font(.poem(size, scaled: false)).foregroundStyle(color).lineLimit(1).fixedSize()
            .padding(EdgeInsets(top: 0, leading: 12, bottom: 3, trailing: 12))
            .sticker(fill: fill, radius: 12, border: 4, shadow: shadow)
    }
}

struct ArtSparkle: View {
    var color: Color = Tokens.Colors.amber
    var size: CGFloat = 18

    var body: some View { ArtGlyph(path: ArtIcon.sparkle, size: size, color: color, width: 3) }
}

private extension Text {
    func artLetter(_ size: CGFloat, _ color: Color) -> some View {
        font(.title(size, scaled: false)).foregroundStyle(color).padding(.top, size / 5)
    }
}

/// The pictures themselves, one per empty screen (the names of `emptyart.py`'s `art_…`).
enum EmptyPictures {
    /// Nothing found: three slots, a magnifier over the last.
    static func search() -> some View {
        EmptyArt {
            ArtSlot(width: 70, height: 46, radius: 12).artPlaced(30, 70)
            ArtSlot(width: 70, height: 46, radius: 12, text: "؟").artPlaced(110, 70)
            ArtSlot(width: 70, height: 46, radius: 12).artPlaced(190, 70)
            ArtDisc(size: 96, fill: Tokens.Colors.lapis, border: 6, shadow: ArtShadow.lifted) { ArtGlyph(path: ArtIcon.search, size: 46, width: 3) }
                .artPlaced(170, 6, rotate: -10)
            ArtSparkle(color: Tokens.Colors.magenta).artPlaced(36, 30)
            ArtSparkle(color: Tokens.Colors.amber, size: 16).artPlaced(150, 150)
        }
    }

    /// The search before anything is typed: the magnifier between two words that can be searched.
    static func searchStart() -> some View {
        EmptyArt(height: 110) {
            ArtDisc(size: 80, fill: Tokens.Colors.lapis, border: 5, shadow: ArtShadow.lifted) { ArtGlyph(path: ArtIcon.search, size: 38, width: 3) }
                .artPlaced(110, 8, rotate: -8)
            ArtWord(text: "سعدی", fill: Tokens.Colors.white, color: Tokens.Colors.ink, size: 17).artPlaced(40, 50, rotate: -6)
            ArtWord(text: "گلستان", fill: Tokens.Colors.fire, size: 17).artPlaced(198, 54, rotate: 7)
            ArtSparkle(size: 16).artPlaced(250, 14)
        }
    }

    /// A book that isn't in the library: a «؟» sticker between two empty places.
    static func library() -> some View {
        EmptyArt(height: 180) {
            ArtSlot(width: 64, height: 90, radius: 10).artPlaced(30, 60)
            ArtSlot(width: 64, height: 90, radius: 10).artPlaced(206, 60)
            ArtTile(width: 76, height: 108, fill: Tokens.Colors.magenta, radius: 12, border: 5, shadow: ArtShadow.lifted) {
                Text("؟").artLetter(40, Tokens.Colors.white).padding(.top, 3)
            }
            .artPlaced(112, 30, rotate: 6)
            ArtSparkle().artPlaced(60, 30)
            ArtSparkle(color: Tokens.Colors.lapis, size: 16).artPlaced(240, 170)
        }
    }

    /// A page that isn't there: a «؟» card and a «گم شد» word over a dashed place.
    static func notFound() -> some View {
        EmptyArt(height: 180) {
            ArtSlot(width: 180, height: 110, radius: 22).artPlaced(60, 40)
            ArtTile(width: 110, height: 76, fill: Tokens.Colors.white, radius: 18, border: 5, shadow: ArtShadow.lifted) {
                Text("؟").artLetter(34, Color(hex: 0x8A8698))
            }
            .artPlaced(96, 20, rotate: -10)
            ArtWord(text: "گم شد", fill: Tokens.Colors.fire, size: 18, shadow: ArtShadow.lifted).artPlaced(176, 92, rotate: 8)
            ArtSparkle().artPlaced(250, 30)
        }
    }

    /// A poem that didn't come: the red book with a «دوباره» disc.
    static func poemFailed() -> some View {
        EmptyArt {
            ArtTile(width: 96, height: 120, fill: Tokens.Colors.fire, radius: 18, border: 5, shadow: ArtShadow.lifted) { ArtGlyph(path: ArtIcon.book, size: 46) }
                .artPlaced(104, 22, rotate: 6)
            ArtDisc(size: 52, fill: Tokens.Colors.white) { ArtGlyph(path: ArtIcon.refresh, size: 24, color: Tokens.Colors.ink, width: 2.6) }
                .artPlaced(196, 104, rotate: -8)
            ArtSlot(width: 80, height: 34, radius: 10).artPlaced(40, 150)
            ArtSparkle().artPlaced(70, 50)
        }
    }

    /// No internet: a crossed-out cloud over two empty places.
    static func offline() -> some View {
        EmptyArt {
            ArtTile(width: 116, height: 92, fill: Tokens.Colors.white, radius: 26, border: 5, shadow: ArtShadow.lifted) {
                ArtGlyph(path: ArtIcon.cloudOff, size: 52, color: Color(hex: 0x8A8698))
            }
            .artPlaced(96, 26, rotate: -4)
            ArtSlot(width: 90, height: 40, radius: 12).artPlaced(40, 132)
            ArtSlot(width: 90, height: 40, radius: 12).artPlaced(170, 132)
            ArtSparkle(color: Tokens.Colors.lapis, size: 16).artPlaced(232, 30)
        }
    }
}
