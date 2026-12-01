/** The links of a challenge and a game in a message: «yebeyt.com/c/7KQ2» and «yebeyt.com/g/M4R9». A tap on one in a chat opens it in the web app (Play/ChallengeLink.swift). */
const pattern = (): RegExp => /(?:https?:\/\/)?(?:www\.)?yebeyt\.com\/([cg])\/([0-9A-Za-z]{4})(?![0-9A-Za-z])/g;

/** What a link in a text opens: the board of a challenge (`/c/<code>`) or a game that waits (`/g/<code>`). */
export type LinkKind = "challenge" | "game";

const kinds = { c: "challenge", g: "game" } as const;

/** The code of the first challenge link in a text, undefined when there is none. */
export const codeIn = (text: string): string | undefined => [...text.matchAll(pattern())].find((match) => match[1] === "c")?.[2];

/** The text cut into plain parts and links (each with its code and what it opens, which the web app opens at `/c/<code>` or `/g/<code>`). */
export function linked(text: string): { text: string; code?: string; kind?: LinkKind }[] {
  const parts: { text: string; code?: string; kind?: LinkKind }[] = [];
  let from = 0;
  for (const match of text.matchAll(pattern())) {
    if (match.index > from) parts.push({ text: text.slice(from, match.index) });
    parts.push({ text: match[0], code: match[2], kind: kinds[match[1] as "c" | "g"] });
    from = match.index + match[0].length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
