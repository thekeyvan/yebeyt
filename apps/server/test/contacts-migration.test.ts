import { PGlite } from "@electric-sql/pglite";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const folder = fileURLToPath(new URL("../drizzle/", import.meta.url));
const journal = JSON.parse(readFileSync(`${folder}meta/_journal.json`, "utf8")) as { entries: { tag: string }[] };
const MIGRATION = "0016_natural_slapstick";

/** Runs the migration files one by one, as Drizzle's migrator does (statements split at its breakpoints). */
async function apply(db: PGlite, tags: string[]) {
  for (const tag of tags)
    for (const statement of readFileSync(`${folder}${tag}.sql`, "utf8").split("--> statement-breakpoint")) if (statement.trim()) await db.exec(statement);
}
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

describe("the contacts migration on a database that already has identities", () => {
  it("hashes every kept email as the phone does (trimmed, lower-cased) and none of Apple's relay addresses", async () => {
    const tags = journal.entries.map((e) => e.tag);
    const at = tags.indexOf(MIGRATION);
    expect(at).toBeGreaterThan(0);
    const db = new PGlite();
    await apply(db, tags.slice(0, at));
    const user = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;
    await db.exec(`insert into users (id, username) values ('${user(1)}', 'one'), ('${user(2)}', 'two'), ('${user(3)}', 'three'), ('${user(4)}', 'four')`);
    await db.exec(`insert into identities (user_id, provider, subject, email) values
      ('${user(1)}', 'google', 'g1', 'Ali.B+x@Example.com'),
      ('${user(2)}', 'apple', 'a2', 'abc@PrivateRelay.AppleID.com'),
      ('${user(3)}', 'google', 'g3', null),
      ('${user(4)}', 'apple', 'a4', ' padded@example.com ')`);

    await apply(db, [MIGRATION]);

    const rows = await db.query<{ subject: string; email_sha256: string | null }>("select subject, email_sha256 from identities order by subject");
    expect(rows.rows).toEqual([
      { subject: "a2", email_sha256: null },
      { subject: "a4", email_sha256: sha("padded@example.com") },
      { subject: "g1", email_sha256: sha("ali.b+x@example.com") },
      { subject: "g3", email_sha256: null },
    ]);
  });
});
