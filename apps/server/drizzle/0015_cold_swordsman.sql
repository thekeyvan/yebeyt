CREATE TABLE "follows" (
	"follower_id" uuid NOT NULL,
	"followee_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "follows_follower_id_followee_id_pk" PRIMARY KEY("follower_id","followee_id"),
	CONSTRAINT "follows_not_self" CHECK ("follows"."follower_id" <> "follows"."followee_id")
);
--> statement-breakpoint
ALTER TABLE "privacy_settings" ADD COLUMN "reactions_visibility" text DEFAULT 'friends' NOT NULL;--> statement-breakpoint
ALTER TABLE "privacy_settings" ADD COLUMN "findable_by_email" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "visibility" text DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "taste_poets" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "taste_moods" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "follows" ADD CONSTRAINT "follows_follower_id_users_id_fk" FOREIGN KEY ("follower_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follows" ADD CONSTRAINT "follows_followee_id_users_id_fk" FOREIGN KEY ("followee_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "follows_followee" ON "follows" USING btree ("followee_id");--> statement-breakpoint
-- Data: what was hidden stays hidden (the likes and reposts followed `kept_visibility` until now). Accounts stay private (the column default); only the built-in «یه بیت» becomes public so a new person can follow it.
UPDATE "privacy_settings" SET "reactions_visibility" = "kept_visibility";--> statement-breakpoint
UPDATE "users" SET "visibility" = 'public' WHERE "is_house";
--> statement-breakpoint
-- Data: the built-in «یه بیت» shows its likes and daily results to everyone (its page is public, so a new person sees something); its divan stays as the default. The older columns are these columns: `kept_visibility` and `daily_visibility` are the audiences.
INSERT INTO "privacy_settings" ("user_id", "kept_visibility", "daily_visibility", "reactions_visibility", "show_online", "in_global_leaderboard", "messages_from", "game_invites_from", "allow_reposts") SELECT "id", 'friends', 'everyone', 'everyone', true, false, 'friends', 'all', true FROM "users" WHERE "is_house" ON CONFLICT ("user_id") DO UPDATE SET "reactions_visibility" = 'everyone', "daily_visibility" = 'everyone';
