/** The poets of the footer (all in our data), then the most-read books; their pages come with the poet and poem pages. */
export const FOOTER_POETS = [
  { slug: "hafez", name: "حافظ" },
  { slug: "saadi", name: "سعدی" },
  { slug: "moulavi", name: "مولانا" },
  { slug: "ferdousi", name: "فردوسی" },
  { slug: "khayyam", name: "خیام" },
  { slug: "attar", name: "عطار" },
  { slug: "nezami", name: "نظامی" },
] as const;

export const FOOTER_READ = [
  { name: "فال حافظ", href: "/fal" },
  { name: "غزلیات حافظ", href: "/hafez/ghazal" },
  { name: "رباعیات خیام", href: "/khayyam/robaee" },
  { name: "گلستان سعدی", href: "/saadi/golestan" },
  { name: "شاهنامه", href: "/ferdousi/shahname" },
  { name: "مثنوی معنوی", href: "/moulavi/masnavi" },
] as const;
