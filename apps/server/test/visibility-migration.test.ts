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
      "select user_id, kept_visibility, reactions_visibility, daily_visibility, findable_by_email from privacy_settings where user_id <> (select id from users where is_house) order by user_id",
    );
    expect(rows.rows).toEqual([
      { user_id: "00000000-0000-0000-0000-000000000001", kept_visibility: "me", reactions_visibility: "me", daily_visibility: "friends", findable_by_email: true },
      { user_id: "00000000-0000-0000-0000-000000000002", kept_visibility: "friends", reactions_visibility: "friends", daily_visibility: "me", findable_by_email: true },
    ]);
    expect((await db.query("select count(*)::int as n from follows")).rows).toEqual([{ n: 0 }]);

    // The house account shows its likes and daily results to everyone (its page is public, so a new person sees something); its divan stays as the others'.
    const house = await db.query<Record<string, unknown>>(
      `select kept_visibility, reactions_visibility, daily_visibility, findable_by_email, show_online, in_global_leaderboard, messages_from, game_invites_from, allow_reposts
       from privacy_settings where user_id = (select id from users where is_house)`,
    );
    expect(house.rows).toEqual([
      { kept_visibility: "friends", reactions_visibility: "everyone", daily_visibility: "everyone", findable_by_email: true, show_online: true, in_global_leaderboard: false, messages_from: "friends", game_invites_from: "all", allow_reposts: true },
    ]);
  });

  it("keeps the divan setting a house account already has, and the upsert changes nothing the second time", async () => {
    const tags = journal.entries.map((e) => e.tag);
    const db = new PGlite();
    await apply(db, tags.slice(0, tags.indexOf(MIGRATION)));
    await db.exec(`insert into privacy_settings (user_id, kept_visibility, daily_visibility, show_online, in_global_leaderboard, messages_from, game_invites_from, allow_reposts)
      select id, 'me', 'friends', true, false, 'friends', 'all', true from users where is_house`);
    await apply(db, [MIGRATION]);
    const house = "select kept_visibility, reactions_visibility, daily_visibility from privacy_settings where user_id = (select id from users where is_house)";
    expect((await db.query(house)).rows).toEqual([{ kept_visibility: "me", reactions_visibility: "everyone", daily_visibility: "everyone" }]);
    const before = (await db.query("select * from privacy_settings")).rows;
    await db.exec(readFileSync(`${folder}${MIGRATION}.sql`, "utf8").split("--> statement-breakpoint").slice(-1)[0]!);
    expect((await db.query("select * from privacy_settings")).rows).toEqual(before);
  });
});
