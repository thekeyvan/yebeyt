import SwiftUI

/// The screen a `Destination` stands for. A destination whose book, section or poet is unknown shows «این صفحه پیدا نشد».
struct DestinationView: View {
    @Environment(Library.self) private var library
    let destination: Destination

    var body: some View {
        switch destination {
        case .library:
            LibraryScreen()
        case .poetBooks(let slug):
            LibraryScreen(poet: slug)
        case .book(let id):
            if let book = library.book(id: id) { BookScreen(book: book) } else { NotFoundScreen() }
        case .section(let bookId, let sectionId):
            if let book = library.book(id: bookId), let section = book.section(id: sectionId) {
                SectionScreen(book: book, section: section)
            } else {
                NotFoundScreen()
            }
        case .poet(let slug):
            if let poet = library.poet(slug: slug) { PoetScreen(poet: poet) } else { NotFoundScreen() }
        case .search(let query):
            SearchScreen(initial: query)
        case .mood(let key):
            if let mood = library.moods.first(where: { $0.key == key }) { MoodScreen(mood: mood) } else { NotFoundScreen() }
        case .allPoets:
            AllPoetsScreen()
        case .gamesCatalog:
            GamesCatalogScreen()
        case .people:
            PeopleScreen()
        case .contacts(let fromPeople):
            ContactsScreen(fromPeople: fromPeople)
        case .person(let username):
            PersonScreen(username: username)
        case .leaderboard:
            LeaderboardScreen()
        case .friends:
            FriendsScreen()
        case .divan:
            DivanScreen()
        case .privacy:
            PrivacyScreen()
        case .avatar:
            AvatarScreen()
        case .invite:
            InviteScreen()
        case .settings:
            SettingsScreen()
        #if DEBUG
        case .linkedAccounts:
            SettingsScreen(scrollsToLinked: true)
        #endif
        case .badges:
            BadgesScreen()
        case .licenses:
            LicensesScreen()
        case .chat(let id):
            ChatScreen(id: id)
        case .sharedDivan(let username):
            SharedDivanScreen(username: username)
        case .friendRequests:
            RequestsScreen()
        }
    }
}
