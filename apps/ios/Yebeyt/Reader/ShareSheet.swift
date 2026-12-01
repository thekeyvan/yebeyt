import SwiftUI
import UIKit

/// The iOS share sheet, for a text or for any items (the story's image).
struct ShareSheet: UIViewControllerRepresentable {
    let items: [Any]
    /// Told when the sheet closes: whether something was sent (a cancelled sheet says false).
    var completed: (@MainActor (Bool) -> Void)?

    init(text: String) {
        items = [text]
    }

    init(items: [Any], completed: (@MainActor (Bool) -> Void)? = nil) {
        self.items = items
        self.completed = completed
    }

    func makeUIViewController(context: Context) -> UIActivityViewController {
        let controller = UIActivityViewController(activityItems: items, applicationActivities: nil)
        controller.completionWithItemsHandler = { [completed] _, done, _, _ in Task { @MainActor in completed?(done) } }
        return controller
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}
