#if DEBUG
import Foundation

/// `-beytStub 1` on a reader route: the poem has one canned recitation by «فریدون فرح‌اندوز» that starts playing at once and
/// makes no sound, so a simulator screenshot shows the reciter's name with no network (the game's stub is `ListenLoader.stub`).
enum ReaderStub {
    static let recitations: [Recitation] = {
        let json = #"[{"id":1,"audioArtist":"فریدون فرح‌اندوز","audioArtistUrl":"https://ganjoor.net/artist/ff","mp3Url":"https://example.invalid/a.mp3","inSyncWithText":false,"audioOrder":1}]"#
        return (try? JSONDecoder().decode([Recitation].self, from: Data(json.utf8))) ?? []
    }()

    static let makeEngine: MakeRecitationEngine = { _, _, _ in SilentEngine() }

    /// An engine that plays nothing and never ends.
    @MainActor private final class SilentEngine: RecitationEngine {
        let seconds = 0.0
        func play() {}
        func pause() {}
        func stop() {}
        func seek(to seconds: Double) async -> Bool { true }
    }
}
#endif
