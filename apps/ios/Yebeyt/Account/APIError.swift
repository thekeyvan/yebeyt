import Foundation

/// The error codes of the server (`{ "error": "<code>" }`, see packages/api/openapi.json).
enum APIErrorCode: String, Sendable {
    case invalidRequest = "invalid_request"
    case invalidToken = "invalid_token"
    case unauthorized
    case forbidden
    case notFound = "not_found"
    case rateLimited = "rate_limited"
    case usernameTaken = "username_taken"
    case usernameReserved = "username_reserved"
    case usernameTooShort = "username_too_short"
    case usernameTooLong = "username_too_long"
    case usernameBadChars = "username_bad_chars"
    case usernameChangeTooSoon = "username_change_too_soon"
    case appleRevokeFailed = "apple_revoke_failed"
    case providerTaken = "provider_taken"
    case lastIdentity = "last_identity"
    case payloadTooLarge = "payload_too_large"
    case unsupportedMediaType = "unsupported_media_type"
    case internalError = "internal_error"
    case unavailable
    case conflict
    case pointsTooHigh = "points_too_high"
    case badTimestamp = "bad_timestamp"
    case usernameRequired = "username_required"
    case busy
    case alreadyUploaded = "already_uploaded"
    case uploadTimeout = "upload_timeout"
    case messagesClosed = "messages_closed"
    case wrongLetter = "wrong_letter"
    case alreadyPlayed = "already_played"
    case turnOver = "turn_over"
    case badCouplet = "bad_couplet"
    case notYourTurn = "not_your_turn"
    case gameNotActive = "game_not_active"
    case gameFull = "game_full"
    /// A فال دونفره with someone who is not my friend.
    case notFriends = "not_friends"
    /// A page is private: it can't be followed or its activity read (a friend request is the way).
    case pageIsPrivate = "private"
}

/// What went wrong with a call to the server.
enum APIError: Error, Equatable, Sendable {
    /// The server answered with an error. `code` is nil for a code this app doesn't know.
    case server(status: Int, code: APIErrorCode?, allowedAt: String?)
    /// The phone could not reach the server.
    case network
    /// The answer was not what the contract says.
    case badResponse
    /// 503 `busy`: too many uploads at once; try again after this many seconds (the `Retry-After` header).
    case busy(retryAfter: Int)
    /// 409 `identity_in_use`: this Apple or Google sign-in belongs to another account. `username` is that account's,
    /// nil when it has none or when a merge was refused.
    case identityInUse(username: String?)

    var code: APIErrorCode? {
        if case .server(_, let code, _) = self { code } else { nil }
    }

    /// The failure is the connection or the server, not an answer to this request: no internet, a busy server or a 5xx. A screen says «اینترنت نیست»
    /// (`OfflineState`) for these only; any other refusal keeps its own line.
    var isOffline: Bool {
        switch self {
        case .network, .busy: true
        case .server(let status, _, _): status >= 500
        case .badResponse, .identityInUse: false
        }
    }

    /// The server refused the access or refresh token.
    var isUnauthorized: Bool {
        if case .server(let status, _, _) = self { status == 401 } else { false }
    }

    /// The server will never take this request as it is (a client error other than 401, 408 and 429): sending it
    /// again is useless, so a queue drops it. A 409 is the round already counted.
    var isFinal: Bool {
        if case .server(let status, _, _) = self { (400..<500).contains(status) && ![401, 408, 429].contains(status) } else { false }
    }

    /// The Persian line shown to the person. The codes themselves never reach the screen.
    var persianMessage: String {
        switch self {
        case .network: "اینترنت نیست؛ یه بار دیگه امتحان کن."
        case .badResponse: "یه مشکلی پیش اومد؛ یه بار دیگه امتحان کن."
        case .busy: "الان سرور شلوغه؛ یه کم بعد دوباره امتحان کن."
        case .identityInUse: "این ورود مال یه حساب دیگه‌ست."
        case .server(_, let code, _):
            switch code {
            case .usernameTaken: "قبلاً گرفته شده"
            case .usernameTooShort: "حداقل ۳ حرف"
            case .usernameTooLong: "حداکثر ۲۰ حرف"
            case .usernameBadChars: "فقط حروف انگلیسی، عدد، «_» و «.»"
            case .usernameReserved: "این اسم رزرو شده"
            case .usernameChangeTooSoon: "هر ۳۰ روز یه بار می‌شه نام کاربری رو عوض کرد."
            case .rateLimited: "یکم صبر کن و دوباره امتحان کن."
            case .appleRevokeFailed: "الان نشد، یه کم دیگه دوباره امتحان کن"
            case .providerTaken: "یه حساب دیگه از همین نوع از قبل وصله؛ اول اون رو جدا کن."
            case .lastIdentity: "این تنها راه ورودته؛ نمی‌شه جداش کرد."
            case .invalidToken, .unauthorized: "ورود انجام نشد؛ دوباره امتحان کن."
            default: "یه مشکلی پیش اومد؛ یه بار دیگه امتحان کن."
            }
        }
    }
}
