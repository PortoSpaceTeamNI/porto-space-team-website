ALTER TYPE "public"."role" ADD VALUE 'member';--> statement-breakpoint
CREATE TABLE "inventory_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"category" text DEFAULT 'Geral' NOT NULL,
	"description" text,
	"quantity" integer DEFAULT 1 NOT NULL,
	"min_quantity" integer,
	"location" text,
	"status" text DEFAULT 'available' NOT NULL,
	"department_id" uuid,
	"serial_number" text,
	"value_cents" integer,
	"acquired_at" timestamp with time zone,
	"supplier" text,
	"photo_url" text,
	"notes" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_item_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "inventory_loan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"borrower_name" text NOT NULL,
	"borrower_email" text,
	"quantity" integer DEFAULT 1 NOT NULL,
	"loaned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"due_at" timestamp with time zone,
	"returned_at" timestamp with time zone,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_communication" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"channel" text DEFAULT 'email' NOT NULL,
	"direction" text DEFAULT 'out' NOT NULL,
	"summary" text NOT NULL,
	"on_behalf_of" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"author_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_company" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"kind" text DEFAULT 'company' NOT NULL,
	"sector" text,
	"website" text,
	"contact_name" text,
	"contact_email" text,
	"contact_phone" text,
	"stage" text DEFAULT 'prospect' NOT NULL,
	"owner_id" text,
	"next_step" text,
	"next_step_at" timestamp with time zone,
	"value_cents" integer,
	"season" text,
	"notes" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_need" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"area" text,
	"priority" text DEFAULT 'medium' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"company_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_task" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid,
	"title" text NOT NULL,
	"due_at" timestamp with time zone,
	"assignee_id" text,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sponsor" ADD COLUMN "show_on_home" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "timeline_item" ADD COLUMN "tag" text;--> statement-breakpoint
ALTER TABLE "inventory_item" ADD CONSTRAINT "inventory_item_department_id_department_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."department"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_loan" ADD CONSTRAINT "inventory_loan_item_id_inventory_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_loan" ADD CONSTRAINT "inventory_loan_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_communication" ADD CONSTRAINT "partner_communication_company_id_partner_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."partner_company"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_communication" ADD CONSTRAINT "partner_communication_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_company" ADD CONSTRAINT "partner_company_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_need" ADD CONSTRAINT "partner_need_company_id_partner_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."partner_company"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_task" ADD CONSTRAINT "partner_task_company_id_partner_company_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."partner_company"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_task" ADD CONSTRAINT "partner_task_assignee_id_user_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_item_status_idx" ON "inventory_item" USING btree ("status");--> statement-breakpoint
CREATE INDEX "inventory_item_category_idx" ON "inventory_item" USING btree ("category");--> statement-breakpoint
CREATE INDEX "inventory_loan_item_idx" ON "inventory_loan" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "inventory_loan_open_idx" ON "inventory_loan" USING btree ("returned_at");--> statement-breakpoint
CREATE INDEX "partner_comm_company_idx" ON "partner_communication" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "partner_comm_when_idx" ON "partner_communication" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "partner_company_stage_idx" ON "partner_company" USING btree ("stage");--> statement-breakpoint
CREATE INDEX "partner_task_assignee_idx" ON "partner_task" USING btree ("assignee_id");