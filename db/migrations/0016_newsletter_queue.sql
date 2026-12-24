CREATE TABLE "newsletter_queue" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"newsletter_id" uuid NOT NULL,
	"subscriber_id" uuid NOT NULL,
	"resend_tag" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "newsletter_queue" ADD CONSTRAINT "newsletter_queue_newsletter_id_newsletter_id_fk" FOREIGN KEY ("newsletter_id") REFERENCES "public"."newsletter"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "newsletter_queue" ADD CONSTRAINT "newsletter_queue_subscriber_id_newsletter_subscriber_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."newsletter_subscriber"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "newsletter_queue_status_idx" ON "newsletter_queue" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "newsletter_queue_pending_idx" ON "newsletter_queue" USING btree ("newsletter_id","subscriber_id") WHERE "newsletter_queue"."status" = 'pending';