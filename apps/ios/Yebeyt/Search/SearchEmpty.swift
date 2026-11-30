import SwiftUI

/// The search before anything is typed (board `EmptySearchStart`): what can be looked for, with rows that fill the field,
/// and what people look for these days (a fixed list: nothing on the server counts searches).
struct SearchStart: View {
    /// What people look for these days, in the board's order.
    static let trending = ["حافظ", "عشق", "شب یلدا", "خیام", "دلتنگی"]
    /// The example rows: the kind, and a text that finds something; the last is a piece of a couplet.
    static let examples: [(kind: String, text: String, shown: String)] = [
        ("اسم شاعر", "مولانا", "مولانا"),
        ("اسم کتاب", "رباعیات خیام", "رباعیات خیام"),
        ("تیکه‌ای از بیت", "سمرقند و بخارا را", "…سمرقند و بخارا را"),
    ]
    let search: (String) -> Void

    var body: some View {
        VStack(spacing: 14) {
            VStack(spacing: 6) {
                EmptyPictures.searchStart()
                Text("دنبال چی می‌گردی؟").font(.title(24)).foregroundStyle(Tokens.Colors.ink).accessibilityAddTraits(.isHeader)
                Text("هر کدوم از اینا رو می‌شه پیدا کرد:").font(.ui(13)).foregroundStyle(Tokens.Colors.muted)
            }
            .padding(.top, 6)
            VStack(spacing: 8) {
                ForEach(Self.examples, id: \.kind) { example in
                    Button { search(example.text) } label: {
                        HStack(spacing: 10) {
                            Text(example.kind).font(.ui(12, weight: .bold)).foregroundStyle(Color(hex: 0x8A8698)).frame(minWidth: 74, alignment: .leading)
                            Text(example.shown).font(example.kind == "تیکه‌ای از بیت" ? .poem(17) : .ui(15, weight: .medium)).foregroundStyle(Tokens.Colors.ink)
                            Spacer(minLength: 0)
                        }
                        .padding(EdgeInsets(top: 12, leading: 14, bottom: 12, trailing: 14))
                        .background(RoundedRectangle(cornerRadius: 16).fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.05), radius: 3, y: 2))
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("searchExample-\(example.text)")
                }
            }
            VStack(alignment: .leading, spacing: 8) {
                Text("این روزا زیاد می‌گردن").font(.ui(13, weight: .bold)).foregroundStyle(Tokens.Colors.ink)
                WrapLayout(spacing: 8, lineSpacing: 8) {
                    ForEach(Self.trending, id: \.self) { word in
                        Button { search(word) } label: {
                            Text(word).font(.ui(13, weight: .medium)).foregroundStyle(Tokens.Colors.ink)
                                .padding(.horizontal, 14).frame(height: 34)
                                .background(Capsule().fill(Tokens.Colors.white))
                        }
                        .buttonStyle(.plain)
                        .accessibilityIdentifier("searchTrending-\(word)")
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("searchStart")
    }
}

/// A search that found nothing (board `EmptySearchNone`): the words, the closest name when there is one, two ways to try again
/// and «پاک کن و از اول». It repeats what was typed, so a feedback screenshot blanks it.
struct SearchNone: View {
    let query: String
    let suggestion: String?
    let pick: (String) -> Void
    let clear: () -> Void

    var body: some View {
        let typed = query.trimmingCharacters(in: .whitespaces)
        EmptyState(
            title: "چیزی پیدا نکردیم", message: "برای «\(typed)» نه شاعری بود، نه کتابی، نه بیتی.",
            link: EmptyAction("پاک کن و از اول", run: clear)
        ) {
            EmptyPictures.search()
        } extra: {
            if let suggestion { suggestionPill(suggestion) }
            tips(typed)
        }
        .feedbackPrivate()
        .padding(.top, 24)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("searchNone")
    }

    private func suggestionPill(_ name: String) -> some View {
        Button { pick(name) } label: {
            (Text("شاید منظورت ") + Text(name).font(.ui(13, weight: .bold)).foregroundColor(Tokens.Colors.lapis) + Text(" بود؟"))
                .font(.ui(13)).foregroundStyle(Tokens.Colors.ink)
                .padding(.horizontal, 14).padding(.vertical, 8)
                .background(Capsule().fill(Tokens.Colors.white).shadow(color: Tokens.Colors.ink.opacity(0.08), radius: 3, y: 2))
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("searchSuggestion")
    }

    private func tips(_ typed: String) -> some View {
        let first = TextNormalizer.normalize(typed).split(separator: " ").first.map(String.init)
        let fewer = TextNormalizer.normalize(typed).contains(" ") ? first.map { "یه کلمه کمتر بنویس، مثلاً فقط «\($0)»." } : nil
        return VStack(alignment: .leading, spacing: 6) {
            if let fewer { tip(fewer) }
            tip("املای دیگه رو امتحان کن: «کآرام» یا «که آرام».")
        }
        .padding(EdgeInsets(top: 12, leading: 14, bottom: 12, trailing: 14))
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 18).fill(Tokens.Colors.white.opacity(0.7)))
    }

    private func tip(_ text: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Circle().fill(Tokens.Colors.lapis).frame(width: 7, height: 7)
            Text(text).font(.ui(13)).foregroundStyle(Tokens.Colors.muted).lineSpacing(3)
        }
    }
}
