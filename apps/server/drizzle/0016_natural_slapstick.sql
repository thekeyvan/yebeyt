ALTER TABLE "identities" ADD COLUMN "email_sha256" text;--> statement-breakpoint
CREATE INDEX "identities_email_sha256" ON "identities" USING btree ("email_sha256");
--> statement-breakpoint
-- Data: the hash of every address already kept (trimmed, lower-cased, as the phone makes it); Apple's private relay addresses get none, so they are never matched.
UPDATE "identities" SET "email_sha256" = encode(sha256(convert_to(lower(trim("email")), 'UTF8')), 'hex') WHERE "email" IS NOT NULL AND trim("email") <> '' AND lower(trim("email")) NOT LIKE '%@privaterelay.appleid.com';
