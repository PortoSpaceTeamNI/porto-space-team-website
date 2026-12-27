CREATE TABLE "partner_contact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"name" text NOT NULL,
	"role" text,
	"email" text,
	"phone" text,
	"linkedin" text,
	"notes" text,
	"position" integer DEFAULT 0 NOT NULL,
	"legacy_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_counterpart" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"description" text NOT NULL,
	"category" text,
	"project" text,
	"due_at" timestamp with time zone,
	"owner_name" text,
	"delivery_note" text,
	"note" text,
	"done_at" timestamp with time zone,
	"legacy_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_email_template" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"locale" text DEFAULT 'pt' NOT NULL,
	"category" text,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"legacy_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_sponsorship" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"project" text DEFAULT 'geral' NOT NULL,
	"phase" text DEFAULT 'prospeccao' NOT NULL,
	"tier" text,
	"departments" text[] DEFAULT '{}'::text[] NOT NULL,
	"support_kinds" text[] DEFAULT '{}'::text[] NOT NULL,
	"offering" text,
	"asked_cents" integer,
	"cash_cents" integer,
	"in_kind_cents" integer,
	"owner_name" text,
	"next_step" text,
	"next_step_at" timestamp with time zone,
	"notes" text,
	"declined_reason" text,
	"to_confirm" boolean DEFAULT false NOT NULL,
	"legacy_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "partner_communication" ADD COLUMN "author_name" text;--> statement-breakpoint
ALTER TABLE "partner_communication" ADD COLUMN "kind" text DEFAULT 'comm' NOT NULL;--> statement-breakpoint
ALTER TABLE "partner_communication" ADD COLUMN "legacy_id" text;--> statement-breakpoint
ALTER TABLE "partner_company" ADD COLUMN "tags" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "partner_company" ADD COLUMN "origin" text;--> statement-breakpoint
ALTER TABLE "partner_company" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "partner_company" ADD COLUMN "about" text;--> statement-breakpoint
ALTER TABLE "partner_company" ADD COLUMN "last_contact_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "partner_company" ADD COLUMN "legacy_id" text;--> statement-breakpoint
ALTER TABLE "partner_need" ADD COLUMN "project" text;--> statement-breakpoint
ALTER TABLE "partner_need" ADD COLUMN "support_kind" text;--> statement-breakpoint
ALTER TABLE "partner_need" ADD COLUMN "quantity" text;--> statement-breakpoint
ALTER TABLE "partner_need" ADD COLUMN "estimated_cents" integer;--> statement-breakpoint
ALTER TABLE "partner_need" ADD COLUMN "due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "partner_need" ADD COLUMN "requested_by" text;--> statement-breakpoint
ALTER TABLE "partner_need" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "partner_need" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "partner_need" ADD COLUMN "legacy_id" text;--> statement-breakpoint
ALTER TABLE "partner_task" ADD COLUMN "assignee_name" text;--> statement-breakpoint
ALTER TABLE "partner_task" ADD COLUMN "status" text DEFAULT 'todo' NOT NULL;--> statement-breakpoint
ALTER TABLE "partner_task" ADD COLUMN "priority" text DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "partner_task" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "partner_task" ADD COLUMN "created_by_name" text;--> statement-breakpoint
ALTER TABLE "partner_task" ADD COLUMN "legacy_id" text;--> statement-breakpoint
ALTER TABLE "partner_contact" ADD CONSTRAINT "partner_contact_company_id_partner_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."partner_company"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_counterpart" ADD CONSTRAINT "partner_counterpart_company_id_partner_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."partner_company"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_sponsorship" ADD CONSTRAINT "partner_sponsorship_company_id_partner_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."partner_company"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "partner_contact_company_idx" ON "partner_contact" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "partner_counterpart_company_idx" ON "partner_counterpart" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "partner_sponsorship_company_idx" ON "partner_sponsorship" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "partner_sponsorship_phase_idx" ON "partner_sponsorship" USING btree ("phase");--> statement-breakpoint
CREATE UNIQUE INDEX "partner_company_legacy_idx" ON "partner_company" USING btree ("legacy_id");