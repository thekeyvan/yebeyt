import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const folder = fileURLToPath(new URL("../drizzle/", import.meta.url));
const journal = JSON.parse(readFileSync(`${folder}meta/_journal.json`, "utf8")) as { entries: { tag: string }[] };
const MIGRATION = "0015_cold_swordsman";

/** Runs the migration files one by one, as Drizzle's migrator does (statements split at its breakpoints). */
async function apply(db: PGlite, tags: string[]) {
  for (const tag of tags)
    for (const statement of readFileSync(`${folder}${tag}.sql`, "utf8").split("--> statement-breakpoint")) if (statement.trim()) await db.exec(statement);
}

describe("the public profiles migration on a database that already has accounts", () => {
  it("keeps every account private, carries the reactions setting over from the divan's and makes only the house public", async () => {
    const tags = journal.entries.map((e) => e.tag);
    const at = tags.indexOf(MIGRATION);
    expect(at).toBeGreaterThan(0);
    const db = new PGlite();
    await apply(db, tags.slice(0, at));

    await db.exec(`insert into users (id, username) values ('00000000-0000-0000-0000-000000000001', 'old'), ('00000000-0000-0000-0000-000000000002', 'other')`);
    const settings = (id: string, kept: string, daily: string) =>
      `insert into privacy_settings (user_id, kept_visibility, daily_visibility, show_online, in_global_leaderboard, messages_from, game_invites_from, allow_reposts)
       values ('${id}', '${kept}', '${daily}', true, false, 'friends', 'all', true)`;
    await db.exec(settings("00000000-0000-0000-0000-000000000001", "me", "friends"));
    await db.exec(settings("00000000-0000-0000-0000-000000000002", "friends", "me"));

    await apply(db, [MIGRATION]);

    const users = await db.query<{ username: string; visibility: string; is_house: boolean; taste_poets: string[] }>("select username, visibility, is_house, taste_poets from users order by username");
    expect(users.rows).toEqual([
      { username: "old", visibility: "private", is_house: false, taste_poets: [] },
      { username: "other", visibility: "private", is_house: false, taste_poets: [] },
      { username: "yebeyt", visibility: "public", is_house: true, taste_poets: [] },
    ]);
    const rows = await db.query<Record<string, unknown>>(
      "select user_id, kept_visibility, reactions_visibility, daily_visibility, findable_by_email from privacy_settings order by user_id",
    );
    expect(rows.rows).toEqual([
      { user_id: "00000000-0000-0000-0000-000000000001", kept_visibility: "me", reactions_visibility: "me", daily_visibility: "friends", findable_by_email: true },
      { user_id: "00000000-0000-0000-0000-000000000002", kept_visibility: "friends", reactions_visibility: "friends", daily_visibility: "me", findable_by_email: true },
    ]);
    expect((await db.query("select count(*)::int as n from follows")).rows).toEqual([{ n: 0 }]);
  });
});
