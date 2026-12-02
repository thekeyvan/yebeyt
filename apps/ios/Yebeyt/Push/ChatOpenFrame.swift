import Foundation

extension LiveEvent {
    /// The frame that tells the server which chat is on screen (`null` when none is): `{"conversationId":…,"type":"chat.open"}`.
    /// The server sends no push for a message in that chat.
    static func chatOpenFrame(conversationId: String?) -> String {
        let frame: [String: Any] = ["type": "chat.open", "conversationId": conversationId ?? NSNull()]
        let data = (try? JSONSerialization.data(withJSONObject: frame, options: .sortedKeys)) ?? Data()
        return String(decoding: data, as: UTF8.self)
    }
}
