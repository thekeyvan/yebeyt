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
    static let check = "M5 12.5l4.5 4.5L19 7.5"
    static let clock = "M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0zM12 7.5V12l3 2"
    static let mute = "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5"
    static let medal = "M6.5 15a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0zM8.5 10.5L6 3h4l2 5 2-5h4l-2.5 7.5"
    static let users = "M5.5 8.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 7.8M18.5 14.4A6.5 6.5 0 0 1 21.5 20"
    static let link = "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"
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

/// A small pill sticker («تا فردا», «۱۰۰ امتیاز»).
struct ArtPill: View {
    let text: String
    var fill: Color = Tokens.Colors.amber
    var color: Color = Tokens.Colors.ink
    var size: CGFloat = 13

    var body: some View {
        Text(text).font(.ui(size, weight: .bold, scaled: false)).foregroundStyle(color).lineLimit(1).fixedSize()
            .padding(.horizontal, 8).padding(.vertical, 3)
            .sticker(fill: fill, radius: 999, border: 3, shadow: ArtShadow.resting)
    }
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

    /// Today's puzzle is solved: the green check with the points and «تا فردا».
    static func done(points: Int) -> some View {
        EmptyArt {
            ArtDisc(size: 110, fill: Tokens.Colors.green, border: 7, shadow: ArtShadow.lifted) { ArtGlyph(path: ArtIcon.check, size: 56, width: 3.4) }
                .artPlaced(100, 30, rotate: -6)
            ArtPill(text: "تا فردا", fill: Tokens.Colors.ink, color: Tokens.Colors.white, size: 14).artPlaced(196, 120, rotate: 6)
            ArtPill(text: "\(PersianDigits.string(points)) امتیاز", size: 14).artPlaced(30, 120, rotate: -8)
            ArtSparkle(color: Tokens.Colors.magenta).artPlaced(60, 40)
            ArtSparkle(color: Tokens.Colors.lapis).artPlaced(232, 40)
            ArtSparkle(size: 14).artPlaced(150, 160)
        }
    }

    /// Today's puzzle didn't come: four empty places and the clock.
    static func dailyMissing() -> some View {
        EmptyArt(height: 180) {
            ForEach(0..<4, id: \.self) { index in ArtSlot(width: 52, height: 52, radius: 12).artPlaced(CGFloat(30 + 62 * index), 70) }
            ArtDisc(size: 70, fill: Tokens.Colors.lapis, border: 5, shadow: ArtShadow.lifted) { ArtGlyph(path: ArtIcon.clock, size: 34, width: 2.6) }
                .artPlaced(200, 14, rotate: 10)
            ArtWord(text: "د", fill: Tokens.Colors.amber, color: Tokens.Colors.ink).artPlaced(56, 140, rotate: -10)
            ArtSparkle(color: Tokens.Colors.magenta).artPlaced(40, 30)
        }
    }

    /// A game that needs the internet: the muted disc beside an empty place.
    static func mute() -> some View {
        EmptyArt {
            ArtDisc(size: 100, fill: Tokens.Colors.ink, border: 6, shadow: ArtShadow.lifted) { ArtGlyph(path: ArtIcon.mute, size: 46) }.artPlaced(104, 30, rotate: -6)
            ArtWord(text: "بخون برام", fill: Tokens.Colors.white, color: Tokens.Colors.ink, size: 18).artPlaced(36, 140, rotate: -6)
            ArtSlot(width: 70, height: 38, radius: 12).artPlaced(196, 136)
            ArtSparkle(color: Tokens.Colors.magenta).artPlaced(232, 40)
        }
    }

    /// The three places of the podium, empty; `week` puts the new week's sticker over them, else the medal.
    static func board(week: Bool = false) -> some View {
        EmptyArt {
            ArtSlot(width: 64, height: 76, radius: 12, text: "۲").artPlaced(40, 104)
            ArtSlot(width: 64, height: 106, radius: 12, text: "۱").artPlaced(118, 74)
            ArtSlot(width: 64, height: 56, radius: 12, text: "۳").artPlaced(196, 124)
            if week {
                ArtPill(text: "شنبه · هفته‌ی تازه", fill: Tokens.Colors.fire, color: Tokens.Colors.white).artPlaced(110, 16, rotate: -6)
                ArtSparkle().artPlaced(50, 40)
                ArtSparkle(color: Tokens.Colors.lapis, size: 16).artPlaced(250, 80)
            } else {
                ArtDisc(size: 62, fill: Tokens.Colors.amber, border: 5, shadow: ArtShadow.lifted) { ArtGlyph(path: ArtIcon.medal, size: 30, color: Tokens.Colors.ink) }
                    .artPlaced(126, 6, rotate: 10)
                ArtSparkle(color: Tokens.Colors.lapis).artPlaced(60, 50)
                ArtSparkle(color: Tokens.Colors.fire, size: 16).artPlaced(236, 70)
            }
        }
    }

    /// Nobody here yet: me between two places for friends. `initial` is the first letter of my name; without a name the friends' icon.
    static func friends(initial: String? = nil) -> some View {
        EmptyArt {
            ArtSlot(width: 66, height: 66, radius: 33, text: "+").artPlaced(26, 70)
            ArtSlot(width: 66, height: 66, radius: 33, text: "+").artPlaced(208, 70)
            me(size: 84, initial: initial).artPlaced(108, 50)
            ArtPill(text: "دوستات اینجا میان", fill: Tokens.Colors.white, color: Tokens.Colors.ink, size: 12).artPlaced(70, 146, rotate: -3)
            ArtSparkle(color: Tokens.Colors.magenta).artPlaced(200, 26)
        }
    }

    /// The lobby's card: me, the link of the game and two places for friends.
    static func lobbyLink(initial: String? = nil) -> some View {
        EmptyArt(height: 126) {
            ArtSlot(width: 60, height: 60, radius: 30, text: "+").artPlaced(40, 30)
            ArtSlot(width: 60, height: 60, radius: 30, text: "+").artPlaced(200, 30)
            me(size: 72, initial: initial).artPlaced(114, 14)
            ArtPill(text: "yebeyt.com/g/7KQ2", fill: Tokens.Colors.white, color: Tokens.Colors.lapis, size: 12).artPlaced(112, 92, rotate: -3)
        }
    }

    /// The games tab's card: the مشاعره sticker between two empty places.
    static func gamesFriends() -> some View {
        EmptyArt(height: 100) {
            ArtSlot(width: 58, height: 58, radius: 29).artPlaced(46, 30)
            ArtSlot(width: 58, height: 58, radius: 29).artPlaced(196, 30)
            GameIcon(kind: .mosh, size: 70).artPlaced(116, 14, rotate: -6)
            ArtSparkle().artPlaced(250, 20)
        }
    }

    /// A challenge or game that is over or wrong: its code on a card, «تموم شد» over it. A game has no code to show: «؟».
    static func challengeGone(code: String?) -> some View {
        EmptyArt(height: 190) {
            ArtTile(width: 180, height: 96, fill: Tokens.Colors.white, radius: 20, border: 5, shadow: ArtShadow.lifted) {
                VStack(spacing: 4) {
                    Text(code == nil ? "بازی" : "کد چالش").font(.ui(12, scaled: false)).foregroundStyle(Color(hex: 0x8A8698))
                    Text(code ?? "؟").font(.title(30, scaled: false)).tracking(2).foregroundStyle(Tokens.Colors.ink).padding(.top, 3)
                        .environment(\.layoutDirection, .leftToRight)
                }
            }
            .artPlaced(60, 50, rotate: -6)
            ArtPill(text: "تموم شد", fill: Tokens.Colors.fire, color: Tokens.Colors.white).artPlaced(180, 26, rotate: 10)
            ArtSlot(width: 80, height: 30, radius: 10).artPlaced(40, 150)
            ArtSparkle().artPlaced(250, 140)
        }
    }

    /// The first letter of a name, for `friends` and `lobbyLink`.
    static func initial(of name: String?) -> String? { name?.first.map(String.init) }

    /// My place in a picture: an amber disc with the first letter of my name, or the friends' icon.
    private static func me(size: CGFloat, initial: String?) -> some View {
        ArtDisc(size: size, fill: Tokens.Colors.amber, border: 5, shadow: ArtShadow.lifted) {
            if let initial {
                Text(initial).font(.title(size / 2 - 4, scaled: false)).foregroundStyle(Tokens.Colors.ink).padding(.top, 4)
            } else {
                ArtGlyph(path: ArtIcon.users, size: size * 0.45, color: Tokens.Colors.ink)
            }
        }
    }
}
