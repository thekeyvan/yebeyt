import Foundation

/// The two rings of a فال دونفره: mine follows my finger, theirs follows what the socket says about the other finger. Each is
/// a `FalHold` (it fills over two seconds), and like it the model keeps no clock: every call says what time it is.
/// The server decides when the divan opens (both held together for two seconds), so a ring that is full only waits:
/// `fal.opened` is what ends it. When somebody lets go while both held, the server sends `fal.reset` and both start again.
struct FalPairHold: Equatable {
    private(set) var mine = FalHold()
    private(set) var theirs = FalHold()
    /// My finger is down.
    private(set) var fingerDown = false
    /// The other finger is down, as the server last said.
    private(set) var theirHolding = false
    /// The ghazal, once the server opened the divan.
    private(set) var path: String?

    var isOpened: Bool { path != nil }

    /// A frame at a time matters while a ring is filling or draining.
    var isActive: Bool { mine.isActive || theirs.isActive }

    /// The haptic of my ring (see `FalHold.pulse`); the success is the opening, not a full ring, since the server may still wait.
    var pulse: Int { isOpened ? 3 : min(mine.pulse, 2) }

    /// My finger went down. True when the server should be told (once per touch).
    @discardableResult
    mutating func press(at date: Date) -> Bool {
        guard !fingerDown, !isOpened else { return false }
        fingerDown = true
        mine.press(at: date)
        return true
    }

    /// My finger lifted. True when the server should be told.
    @discardableResult
    mutating func release(at date: Date) -> Bool {
        guard fingerDown else { return false }
        fingerDown = false
        Self.letGo(&mine, at: date)
        return true
    }

    /// The other finger went down or lifted.
    mutating func theirHold(_ holding: Bool, at date: Date) {
        guard !isOpened, holding != theirHolding else { return }
        theirHolding = holding
        if holding { theirs.press(at: date) } else { Self.letGo(&theirs, at: date) }
    }

    /// `fal.reset`: both rings are empty; a finger that is still down starts its ring again.
    mutating func reset(at date: Date) {
        guard !isOpened else { return }
        mine.reset()
        theirs.reset()
        if fingerDown { mine.press(at: date) }
        if theirHolding { theirs.press(at: date) }
    }

    /// `fal.opened` (or the game read later): the ghazal. Both rings are full.
    mutating func open(path: String) {
        guard !isOpened else { return }
        self.path = path
        fingerDown = false
        mine.finish()
        theirs.finish()
    }

    /// The socket was lost and came back: the server let go of me when my last socket closed, and I may have missed the other finger
    /// lifting. Both fingers are taken as up and both rings are empty (a finger that is really still down is told again by its next touch).
    mutating func clear() {
        guard !isOpened else { return }
        mine.reset()
        theirs.reset()
        fingerDown = false
        theirHolding = false
    }

    mutating func advance(to date: Date) {
        mine.advance(to: date)
        theirs.advance(to: date)
    }

    /// A ring that was filled to the end has nothing to drain: it empties at once.
    private static func letGo(_ ring: inout FalHold, at date: Date) {
        ring.release(at: date)
        if ring.isDone { ring.reset() }
    }

    // MARK: Lines under the faces

    /// «نگه دار…», «نگه داشتی، منتظر سارا».
    func myLine(other: String) -> String {
        switch (fingerDown, theirHolding) {
        case (false, _): "نگه دار…"
        case (true, true): "نگه داشتی"
        case (true, false): "نگه داشتی، منتظر \(other)"
        }
    }

    /// «نگه داشته، منتظر توئه», «نگه داشته», «هنوز نگه نداشته».
    var theirLine: String {
        switch (theirHolding, fingerDown) {
        case (false, _): "هنوز نگه نداشته"
        case (true, false): "نگه داشته، منتظر توئه"
        case (true, true): "نگه داشته"
        }
    }
}
