ALTER TABLE "newsletter_subscriber" ADD COLUMN "confirmed_at" timestamp with time zone;--> statement-breakpoint
UPDATE "newsletter_subscriber" SET "confirmed_at" = "subscribed_at" WHERE "confirmed_at" IS NULL;
