ALTER TABLE "games" DROP CONSTRAINT "games_turn_seconds";--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "fal_path" text;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_turn_seconds" CHECK ("games"."turn_seconds" in (2, 8, 30, 120, 86400));