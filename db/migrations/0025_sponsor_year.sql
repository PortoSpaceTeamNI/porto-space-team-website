ALTER TABLE "sponsor" ADD COLUMN "year" text;--> statement-breakpoint
-- os patrocinadores que já existiam são os da época em curso
UPDATE "sponsor" SET "year" = '2026/27' WHERE "year" IS NULL;--> statement-breakpoint
ALTER TABLE "sponsor" ALTER COLUMN "year" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "sponsor_year_idx" ON "sponsor" USING btree ("year");--> statement-breakpoint
INSERT INTO "site_setting" ("key", "value") VALUES ('sponsor_years', '{"years": ["2026/27"], "active": "2026/27"}'::jsonb) ON CONFLICT ("key") DO NOTHING;
