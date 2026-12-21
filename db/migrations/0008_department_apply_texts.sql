ALTER TABLE "department" ADD COLUMN "apply_description" jsonb;--> statement-breakpoint
ALTER TABLE "department" ADD COLUMN "apply_requirements" jsonb DEFAULT '[]'::jsonb NOT NULL;