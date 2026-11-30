import SwiftUI

/// The poet page's books: the one book as a card with its sections under it, or the shelf of covers.
struct PoetBooks: View {
    @Environment(Library.self) private var library
    let poet: LibraryPoet

    var body: some View {
        let books = library.books(of: poet.slug)
        if let only = books.first, books.count == 1, let sections = only.sections, sections.count > 1 {
            OneBook(book: only, poet: poet, sections: sections)
        } else if !books.isEmpty {
            Shelf(books: books, poet: poet)
        }
    }
}

/// «کتابِ حافظ»: the cover, where reading was left, «باز کن», and a tile for each section.
private struct OneBook: View {
    @Environment(Library.self) private var library
    @Environment(ReadingProgress.self) private var progress
    let book: LibraryBook
    let poet: LibraryPoet
    let sections: [BookSection]
    @State private var fraction = 0.0

    private var last: ReadingProgress.Last? {
        progress.last.flatMap { $0.path.hasPrefix(book.path + "/") ? $0 : nil }
    }

    var body: some View {
        VStack(spacing: 12) {
            NavigationLink(value: Destination.book(book.id)) { header }
                .buttonStyle(.plain)
                .accessibilityIdentifier("poetBook")
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 2), spacing: 8) {
                ForEach(sections) { section in
                    NavigationLink(value: Destination.section(book: book.id, section: section.id)) { tile(section) }
                        .buttonStyle(.plain)
                        .accessibilityIdentifier("poetSection-\(section.id)")
                }
            }
        }
        .padding(14)
        .background {
            RoundedRectangle(cornerRadius: 24).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.10), radius: 6, x: 0, y: 3)
        }
        .task(id: last?.path) {
            guard let path = last?.path else { return }
            fraction = (try? await library.index(of: book))?.fraction(of: path) ?? 0
        }
    }

    private var header: some View {
        HStack(spacing: 14) {
            BookCover(color: book.color).frame(width: 84)
            VStack(alignment: .leading, spacing: 5) {
                Text("کتابِ \(poet.name)").font(.ui(11, weight: .bold)).foregroundStyle(Tokens.Colors.muted)
                Text(book.title).font(.title(24)).foregroundStyle(Tokens.Colors.ink).lineLimit(2).fixedSize(horizontal: false, vertical: true)
                if let last {
                    Text("ادامه: \(last.title)").font(.ui(12)).foregroundStyle(Color(hex: 0x4A4660))
                    ProgressBar(fraction: fraction, height: 6, track: Tokens.Colors.trackLight, fill: Tokens.Colors.lapis)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Text("باز کن")
                .font(.ui(13, weight: .bold))
                .foregroundStyle(Tokens.Colors.white)
                .padding(.horizontal, 14)
                .padding(.vertical, 8)
                .background(Capsule().fill(Tokens.Colors.lapis))
        }
        .contentShape(Rectangle())
    }

    /// A page with the book's spine on its edge.
    private func tile(_ section: BookSection) -> some View {
        HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 0) {
                Text(section.title).font(.ui(14, weight: .bold)).foregroundStyle(Tokens.Colors.ink).lineLimit(2)
                Text("\(PersianDigits.string(section.count)) \(section.unit)").font(.ui(11)).foregroundStyle(Tokens.Colors.muted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            LineIcon(shape: ChevronLeftIcon(), size: 14, lineWidth: 2.6, fill: nil).foregroundStyle(Tokens.Colors.muted)
        }
        .padding(EdgeInsets(top: 9, leading: 16, bottom: 9, trailing: 10))
        .frame(maxWidth: .infinity, minHeight: 54, alignment: .leading)
        .background(Color(hex: 0xFBF8F1))
        .overlay(alignment: .leading) { Rectangle().fill(book.color.color).frame(width: 6) }
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .contentShape(Rectangle())
    }
}

/// «کتاب‌های سعدی · ۶ کتاب» and a row of covers that scrolls sideways.
private struct Shelf: View {
    let books: [LibraryBook]
    let poet: LibraryPoet

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("کتاب‌های \(poet.name)").font(.title(22)).foregroundStyle(Tokens.Colors.ink).accessibilityAddTraits(.isHeader)
                Text("\(PersianDigits.string(books.count)) کتاب").font(.ui(12)).foregroundStyle(Tokens.Colors.muted)
                    .frame(maxWidth: .infinity, alignment: .leading)
                NavigationLink(value: Destination.poetBooks(poet.slug)) {
                    Text("همه").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.lapis)
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("poetBooksAll")
            }
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: 14) {
                    ForEach(books) { book in
                        NavigationLink(value: Destination.book(book.id)) { cover(book) }
                            .buttonStyle(.plain)
                            .accessibilityIdentifier("poetBook-\(book.id)")
                    }
                }
                .padding(.horizontal, 18)
                .padding(.top, 4)
                .padding(.bottom, 2)
            }
            .scrollIndicators(.hidden)
            .padding(.horizontal, -18)
        }
    }

    private func cover(_ book: LibraryBook) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            BookCover(color: book.color)
            Text(book.title).font(.title(15)).foregroundStyle(Tokens.Colors.ink).lineLimit(2).fixedSize(horizontal: false, vertical: true)
            Text(book.type.kind).font(.ui(11)).foregroundStyle(Tokens.Colors.muted).padding(.top, -4)
        }
        .frame(width: 96, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}
