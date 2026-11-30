import Foundation

/// The press-and-hold ring of the fal: it fills over two seconds while a finger is down, and letting go early drains it
/// back to nothing (no penalty). The model keeps no clock of its own: every call says what time it is, so the view's
/// frames and the tests drive it the same way.
struct FalHold: Equatable {
    static let duration: TimeInterval = 2
    static let drainDuration: TimeInterval = 0.35

    private enum Phase: Equatable {
        case idle
        case holding(since: Date)
        case draining(from: Double, since: Date)
        case done
    }

    private var phase = Phase.idle
    private var now = Date.distantPast

    /// How full the ring is, from 0 to 1.
    var progress: Double {
        switch phase {
        case .idle: 0
        case .holding(let since): min(1, max(0, now.timeIntervalSince(since) / Self.duration))
        case .draining(let from, let since): from * max(0, 1 - now.timeIntervalSince(since) / Self.drainDuration)
        case .done: 1
        }
    }

    /// A finger is down or the ring is draining: frames matter.
    var isActive: Bool {
        switch phase {
        case .holding, .draining: true
        case .idle, .done: false
        }
    }

    var isHolding: Bool {
        if case .holding = phase { true } else { false }
    }

    var isDone: Bool { phase == .done }

    /// The haptic that goes with the ring: 0 none, 1 light (the press), 2 medium (half way), 3 the success at the end.
    /// A view turns each change of it into one tap.
    var pulse: Int {
        switch phase {
        case .idle, .draining: 0
        case .holding: progress >= 0.5 ? 2 : 1
        case .done: 3
        }
    }

    mutating func press(at date: Date) {
        guard phase != .done else { return }
        now = date
        phase = .holding(since: date)  // starts over, even while it drains
    }

    /// Lets go. True when the ring had been held to the end (it completes, once, here or in `advance`).
    @discardableResult
    mutating func release(at date: Date) -> Bool {
        if advance(to: date) { return true }
        if case .holding = phase {
            let held = progress
            phase = held > 0 ? .draining(from: held, since: date) : .idle
        }
        return false
    }

    /// Moves the clock on. True exactly once: when the ring completes.
    @discardableResult
    mutating func advance(to date: Date) -> Bool {
        now = date
        switch phase {
        case .holding(let since) where date.timeIntervalSince(since) >= Self.duration:
            phase = .done
            return true
        case .draining(_, let since) where date.timeIntervalSince(since) >= Self.drainDuration:
            phase = .idle
        default:
            break
        }
        return false
    }

    /// «باز کن» for VoiceOver: opens at once.
    mutating func finish() {
        phase = .done
    }

    mutating func reset() {
        phase = .idle
    }
}
