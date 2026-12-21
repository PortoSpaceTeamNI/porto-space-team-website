CREATE TABLE "application_answer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"field_key" text NOT NULL,
	"type" text NOT NULL,
	"label" jsonb NOT NULL,
	"value" text,
	"file_path" text,
	"file_name" text,
	"file_size" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "form_field" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"type" text NOT NULL,
	"label" jsonb NOT NULL,
	"help" jsonb,
	"placeholder" jsonb,
	"required" boolean DEFAULT false NOT NULL,
	"options" jsonb,
	"file_kind" text,
	"max_mb" integer,
	"position" integer DEFAULT 0 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "form_field_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "application" ALTER COLUMN "cv_path" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "application" ALTER COLUMN "letter_path" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "application_answer" ADD CONSTRAINT "application_answer_application_id_application_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."application"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "answer_app_field_unique" ON "application_answer" USING btree ("application_id","field_key");--> statement-breakpoint
CREATE INDEX "form_field_position_idx" ON "form_field" USING btree ("position");
--> statement-breakpoint
-- Campos de origem (idempotente): o formulário fica igual ao atual sem ação no admin.
INSERT INTO "form_field" ("key","type","label","help","placeholder","required","options","file_kind","max_mb","position","enabled","system") VALUES
('name','text','{"pt": "Nome completo", "en": "Full name"}'::jsonb,NULL,NULL,true,NULL,NULL,NULL,1,true,true),
('email','text','{"pt": "Email", "en": "Email"}'::jsonb,'{"pt": "Podes usar o email institucional (@up.pt) ou pessoal.", "en": "You can use your university (@up.pt) or personal email."}'::jsonb,NULL,true,NULL,NULL,NULL,2,true,true),
('course','text','{"pt": "Curso", "en": "Degree / course"}'::jsonb,NULL,NULL,true,NULL,NULL,NULL,3,true,true),
('yearOfStudy','select','{"pt": "Ano", "en": "Year"}'::jsonb,NULL,'{"pt": "Seleciona", "en": "Select"}'::jsonb,true,'[{"value": "1", "label": {"pt": "1.º ano", "en": "1st year"}}, {"value": "2", "label": {"pt": "2.º ano", "en": "2nd year"}}, {"value": "3", "label": {"pt": "3.º ano", "en": "3rd year"}}, {"value": "4", "label": {"pt": "4.º ano", "en": "4th year"}}, {"value": "5", "label": {"pt": "5.º ano", "en": "5th year"}}, {"value": "phd", "label": {"pt": "Doutoramento", "en": "PhD"}}, {"value": "other", "label": {"pt": "Outro", "en": "Other"}}]'::jsonb,NULL,NULL,4,true,true),
('linkedin','url','{"pt": "LinkedIn", "en": "LinkedIn"}'::jsonb,NULL,NULL,false,NULL,NULL,NULL,5,true,true),
('github','url','{"pt": "GitHub", "en": "GitHub"}'::jsonb,NULL,NULL,false,NULL,NULL,NULL,6,true,true),
('experience','textarea','{"pt": "Experiência relevante", "en": "Relevant experience"}'::jsonb,NULL,'{"pt": "Projetos, competições, estágios, tecnologias que dominas…", "en": "Projects, competitions, internships, technologies you know…"}'::jsonb,false,NULL,NULL,NULL,7,true,true),
('cv','file','{"pt": "Curriculum Vitae", "en": "Curriculum Vitae"}'::jsonb,NULL,NULL,true,NULL,'doc',4,8,true,true),
('letter','file','{"pt": "Carta de motivação", "en": "Cover letter"}'::jsonb,NULL,NULL,true,NULL,'doc',4,9,true,true)
ON CONFLICT ("key") DO NOTHING;
