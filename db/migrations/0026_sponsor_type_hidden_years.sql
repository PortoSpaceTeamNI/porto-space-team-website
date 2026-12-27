ALTER TABLE "sponsor_category" ADD COLUMN "hidden_years" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
-- o que estava escondido em geral fica escondido nos anos que já existem
UPDATE "sponsor_category" SET "hidden_years" = ARRAY(SELECT jsonb_array_elements_text("value"->'years') FROM "site_setting" WHERE "key" = 'sponsor_years') WHERE "visible" = false;
