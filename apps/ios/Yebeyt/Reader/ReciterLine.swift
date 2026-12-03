import SwiftUI

/// «با صدای <name>»: Ganjoor asks that every recitation names its reciter. Small and quiet; nothing when the name is not known.
struct ReciterLine: View {
    let artist: String

    var body: some View {
        if !artist.isEmpty {
            Text("با صدای \(artist)")
                .font(.ui(12))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .accessibilityIdentifier("reciter")
        }
    }
}
