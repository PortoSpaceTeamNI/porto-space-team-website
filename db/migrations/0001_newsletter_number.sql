ALTER TABLE "newsletter" ADD COLUMN "number" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "newsletter" ADD CONSTRAINT "newsletter_number_unique" UNIQUE("number");