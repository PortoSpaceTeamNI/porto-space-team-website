import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Tipos auxiliares                                                    */
/* ------------------------------------------------------------------ */

export type Localized = { en: string; pt: string };

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

export const roleEnum = pgEnum("role", ["owner", "admin", "recruiter", "editor", "viewer", "member"]);
export const approvalEnum = pgEnum("approval_status", ["PENDING", "APPROVED", "REJECTED"]);

/** Estado de uma candidatura NUM departamento (cada departamento avalia à parte). */
export const choiceStatusEnum = pgEnum("choice_status", [
  "new",
  "reviewing",
  "interview",
  "accepted",
  "rejected",
]);

export const contactSubjectEnum = pgEnum("contact_subject", [
  "sponsorship",
  "partnership",
  "media",
  "other",
]);
export const contactStatusEnum = pgEnum("contact_status", ["new", "read", "replied"]);
export const emailStatusEnum = pgEnum("email_status", ["sent", "failed"]);

/* ------------------------------------------------------------------ */
/* Auth (tabelas esperadas pelo better-auth)                            */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  // campos adicionais PST
  role: roleEnum("role").notNull().default("viewer"),
  approvalStatus: approvalEnum("approval_status").notNull().default("PENDING"),
  departmentId: uuid("department_id"),
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
});

/** Convites para o painel. O registo só é possível com um convite ativo para o email. */
export const adminInvite = pgTable(
  "admin_invite",
  {
    id: id(),
    email: text("email").notNull(),
    role: roleEnum("role").notNull().default("viewer"),
    invitedBy: text("invited_by").references(() => user.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("admin_invite_email_idx").on(t.email)],
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* Departamentos                                                       */
/* ------------------------------------------------------------------ */

export const department = pgTable(
  "department",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    code: text("code").notNull(), // ex.: "AVI", "PROP"
    name: jsonb("name").$type<Localized>().notNull(),
    description: jsonb("description").$type<Localized>().notNull(),
    skills: jsonb("skills").$type<Localized[]>().notNull().default([]),
    position: integer("position").notNull().default(0),
    /** Aceita candidaturas neste momento? */
    open: boolean("open").notNull().default(true),
    visible: boolean("visible").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("department_position_idx").on(t.position)],
);

/* ------------------------------------------------------------------ */
/* Recrutamento                                                        */
/* ------------------------------------------------------------------ */

/** Ciclo de recrutamento (ex.: "2026/27"). Permite arquivar um ciclo inteiro. */
export const recruitmentCycle = pgTable("recruitment_cycle", {
  id: id(),
  name: text("name").notNull(),
  active: boolean("active").notNull().default(false),
  opensAt: timestamp("opens_at", { withTimezone: true }),
  closesAt: timestamp("closes_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const application = pgTable(
  "application",
  {
    id: id(),
    /** Referência pública, ex.: APP-LX3K9-A1B2C3D4 (usada pelo candidato) */
    ref: text("ref").notNull().unique(),
    cycleId: uuid("cycle_id").references(() => recruitmentCycle.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    course: text("course").notNull(),
    yearOfStudy: text("year_of_study").notNull(),
    linkedin: text("linkedin"),
    github: text("github"),
    experience: text("experience"),
    /** Caminhos no Blob PRIVADO (nunca URLs públicos) */
    cvPath: text("cv_path"),
    letterPath: text("letter_path"),
    locale: text("locale").notNull().default("pt"),
    notes: text("notes"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("application_email_idx").on(t.email),
    index("application_archived_idx").on(t.archivedAt),
    index("application_cycle_idx").on(t.cycleId),
  ],
);

/** Um departamento escolhido, com ordem de preferência e estado próprio. */
export const applicationChoice = pgTable(
  "application_choice",
  {
    applicationId: uuid("application_id")
      .notNull()
      .references(() => application.id, { onDelete: "cascade" }),
    departmentId: uuid("department_id")
      .notNull()
      .references(() => department.id, { onDelete: "restrict" }),
    /** 1 = primeira opção */
    preference: integer("preference").notNull(),
    status: choiceStatusEnum("status").notNull().default("new"),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.applicationId, t.departmentId] }),
    uniqueIndex("choice_pref_unique").on(t.applicationId, t.preference),
    index("choice_department_idx").on(t.departmentId, t.status),
  ],
);

/** Tipo de campo: texto livre para novos tipos não exigirem migração (registo em lib/form-fields/registry). */
export type FormFieldType = string;

export type FormFieldOption = { value: string; label: Localized };
/** Tipos de ficheiro aceites num campo `file`. */
export type FormFileKind = "doc" | "pdf" | "image";

/**
 * Campos do formulário de candidatura (editável no admin).
 * `system` = campo de origem, cuja `key` mapeia para uma coluna de `application`
 * (name, email, course, yearOfStudy, linkedin, github, experience, cv, letter).
 * Os restantes guardam respostas em `application_answer`.
 */
export const formField = pgTable(
  "form_field",
  {
    id: id(),
    key: text("key").notNull().unique(),
    type: text("type").notNull(),
    label: jsonb("label").$type<Localized>().notNull(),
    help: jsonb("help").$type<Localized>(),
    placeholder: jsonb("placeholder").$type<Localized>(),
    required: boolean("required").notNull().default(false),
    options: jsonb("options").$type<FormFieldOption[]>(),
    fileKind: text("file_kind").$type<FormFileKind>(),
    maxMb: integer("max_mb"),
    position: integer("position").notNull().default(0),
    enabled: boolean("enabled").notNull().default(true),
    system: boolean("system").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("form_field_position_idx").on(t.position)],
);

/**
 * Resposta a um campo extra (não-sistema). Sem FK para `form_field` de propósito:
 * apagar um campo NÃO apaga as respostas já recebidas (guardamos a etiqueta no momento da resposta).
 */
export const applicationAnswer = pgTable(
  "application_answer",
  {
    id: id(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => application.id, { onDelete: "cascade" }),
    fieldKey: text("field_key").notNull(),
    type: text("type").notNull(),
    label: jsonb("label").$type<Localized>().notNull(),
    /** Texto/URL/valor escolhido (para `file`, o nome original) */
    value: text("value"),
    /** Caminho no Blob PRIVADO (só `file`) */
    filePath: text("file_path"),
    fileName: text("file_name"),
    fileSize: integer("file_size"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("answer_app_field_unique").on(t.applicationId, t.fieldKey)],
);

/** Disponibilidade de entrevista, por departamento. */
export const interviewSlot = pgTable(
  "interview_slot",
  {
    id: id(),
    departmentId: uuid("department_id")
      .notNull()
      .references(() => department.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    /** Preenchido quando reservado */
    applicationId: uuid("application_id").references(() => application.id, {
      onDelete: "set null",
    }),
    meetUrl: text("meet_url"),
    bookedAt: timestamp("booked_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("slot_dept_start_idx").on(t.departmentId, t.startsAt),
    // uma pessoa só pode ter UMA entrevista por departamento
    uniqueIndex("slot_one_per_app_dept")
      .on(t.applicationId, t.departmentId)
      .where(sql`${t.applicationId} is not null`),
  ],
);

/* ------------------------------------------------------------------ */
/* Contactos e newsletter                                              */
/* ------------------------------------------------------------------ */

export const contact = pgTable(
  "contact",
  {
    id: id(),
    ticket: text("ticket").notNull().unique(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    subject: contactSubjectEnum("subject").notNull(),
    message: text("message").notNull(),
    status: contactStatusEnum("status").notNull().default("new"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("contact_archived_idx").on(t.archivedAt)],
);

export const newsletterSubscriber = pgTable("newsletter_subscriber", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  locale: text("locale").notNull().default("pt"),
  token: text("token").notNull().unique(),
  subscribedAt: timestamp("subscribed_at", { withTimezone: true }).notNull().defaultNow(),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
});

export const newsletter = pgTable("newsletter", {
  id: id(),
  /** Número da edição (#1, #2…), atribuído ao criar */
  number: integer("number").notNull().unique(),
  title: jsonb("title").$type<Localized>().notNull(),
  pdfUrl: text("pdf_url").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  sentCount: integer("sent_count").notNull().default(0),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------------ */
/* Conteúdo do site (editável no admin)                                */
/* ------------------------------------------------------------------ */

export const sponsorCategory = pgTable("sponsor_category", {
  id: id(),
  name: jsonb("name").$type<Localized>().notNull(),
  /** Escalão: 1 = maior destaque */
  tier: integer("tier").notNull().default(1),
  position: integer("position").notNull().default(0),
});

export const sponsor = pgTable(
  "sponsor",
  {
    id: id(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => sponsorCategory.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    url: text("url"),
    logoLight: text("logo_light").notNull(),
    /** Logótipo para dark mode (opcional) */
    logoDark: text("logo_dark"),
    description: jsonb("description").$type<Localized>(),
    position: integer("position").notNull().default(0),
    visible: boolean("visible").notNull().default(true),
    /** Mostrar na faixa de patrocinadores da página inicial */
    showOnHome: boolean("show_on_home").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("sponsor_cat_idx").on(t.categoryId, t.position)],
);

export const project = pgTable("project", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: jsonb("tagline").$type<Localized>().notNull(),
  description: jsonb("description").$type<Localized>().notNull(),
  coverUrl: text("cover_url"),
  logoUrl: text("logo_url"),
  stats: jsonb("stats").$type<{ value: string; label: Localized }[]>().notNull().default([]),
  gallery: jsonb("gallery")
    .$type<{ url: string; type: "image" | "video"; alt: Localized }[]>()
    .notNull()
    .default([]),
  position: integer("position").notNull().default(0),
  visible: boolean("visible").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Competições/eventos (alimenta o countdown e a página de competições) */
export const competition = pgTable("competition", {
  id: id(),
  name: text("name").notNull(),
  description: jsonb("description").$type<Localized>().notNull(),
  location: text("location"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  url: text("url"),
  coverUrl: text("cover_url"),
  featured: boolean("featured").notNull().default(false),
  visible: boolean("visible").notNull().default(true),
});

export const timelineItem = pgTable("timeline_item", {
  id: id(),
  year: integer("year").notNull(),
  title: jsonb("title").$type<Localized>().notNull(),
  subtitle: jsonb("subtitle").$type<Localized>().notNull(),
  images: jsonb("images").$type<string[]>().notNull().default([]),
  /** Categoria opcional (chave: competition, launch, team, ...) */
  tag: text("tag"),
  position: integer("position").notNull().default(0),
});

export const teamMember = pgTable("team_member", {
  id: id(),
  name: text("name").notNull(),
  role: jsonb("role").$type<Localized>().notNull(),
  departmentId: uuid("department_id").references(() => department.id, { onDelete: "set null" }),
  photoUrl: text("photo_url"),
  linkedin: text("linkedin"),
  year: text("year"), // ex.: "2026/27"
  position: integer("position").notNull().default(0),
  visible: boolean("visible").notNull().default(true),
});

/** Pares chave/valor editáveis (números da home, textos soltos) */
export const siteSetting = pgTable("site_setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* Infra                                                               */
/* ------------------------------------------------------------------ */

/** Registo de todos os emails enviados (debug de spam, reenvio, idempotência) */
export const emailLog = pgTable(
  "email_log",
  {
    id: id(),
    to: text("to").notNull(),
    template: text("template").notNull(),
    subject: text("subject").notNull(),
    /** Chave de idempotência, ex.: "application-received:APP-123" */
    dedupeKey: text("dedupe_key"),
    providerId: text("provider_id"),
    status: emailStatusEnum("status").notNull(),
    error: text("error"),
    applicationId: uuid("application_id").references(() => application.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
  },
  (t) => [
    index("email_log_app_idx").on(t.applicationId),
    uniqueIndex("email_log_dedupe_idx")
      .on(t.dedupeKey)
      .where(sql`${t.dedupeKey} is not null and ${t.status} = 'sent'`),
  ],
);

export const rateLimit = pgTable("rate_limit", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

/* ------------------------------------------------------------------ */
/* Relações                                                            */
/* ------------------------------------------------------------------ */

export const applicationRelations = relations(application, ({ many, one }) => ({
  choices: many(applicationChoice),
  cycle: one(recruitmentCycle, { fields: [application.cycleId], references: [recruitmentCycle.id] }),
  slots: many(interviewSlot),
}));

export const applicationChoiceRelations = relations(applicationChoice, ({ one }) => ({
  application: one(application, {
    fields: [applicationChoice.applicationId],
    references: [application.id],
  }),
  department: one(department, {
    fields: [applicationChoice.departmentId],
    references: [department.id],
  }),
}));

export const interviewSlotRelations = relations(interviewSlot, ({ one }) => ({
  department: one(department, { fields: [interviewSlot.departmentId], references: [department.id] }),
  application: one(application, {
    fields: [interviewSlot.applicationId],
    references: [application.id],
  }),
}));

export const sponsorRelations = relations(sponsor, ({ one }) => ({
  category: one(sponsorCategory, { fields: [sponsor.categoryId], references: [sponsorCategory.id] }),
}));

export type Department = typeof department.$inferSelect;
export type Application = typeof application.$inferSelect;
export type FormField = typeof formField.$inferSelect;
export type ApplicationAnswer = typeof applicationAnswer.$inferSelect;
export type ApplicationChoice = typeof applicationChoice.$inferSelect;
export type ChoiceStatus = (typeof choiceStatusEnum.enumValues)[number];
export type Role = (typeof roleEnum.enumValues)[number];

/* ------------------------------------------------------------------ */
/* Inventário da equipa                                                */
/* ------------------------------------------------------------------ */

export const inventoryItem = pgTable(
  "inventory_item",
  {
    id: id(),
    /** Código curto legível, ex.: PST-0042 (etiqueta/QR). */
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    category: text("category").notNull().default("Geral"),
    description: text("description"),
    quantity: integer("quantity").notNull().default(1),
    /** Abaixo disto aparece como "stock baixo" (consumíveis). */
    minQuantity: integer("min_quantity"),
    location: text("location"),
    /** available | in_use | loaned | maintenance | damaged | lost | retired */
    status: text("status").notNull().default("available"),
    departmentId: uuid("department_id").references(() => department.id, { onDelete: "set null" }),
    serialNumber: text("serial_number"),
    /** Valor unitário em cêntimos. */
    valueCents: integer("value_cents"),
    acquiredAt: timestamp("acquired_at", { withTimezone: true }),
    supplier: text("supplier"),
    photoUrl: text("photo_url"),
    notes: text("notes"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("inventory_item_status_idx").on(t.status), index("inventory_item_category_idx").on(t.category)],
);

export const inventoryLoan = pgTable(
  "inventory_loan",
  {
    id: id(),
    itemId: uuid("item_id").notNull().references(() => inventoryItem.id, { onDelete: "cascade" }),
    borrowerName: text("borrower_name").notNull(),
    borrowerEmail: text("borrower_email"),
    quantity: integer("quantity").notNull().default(1),
    loanedAt: timestamp("loaned_at", { withTimezone: true }).notNull().defaultNow(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("inventory_loan_item_idx").on(t.itemId), index("inventory_loan_open_idx").on(t.returnedAt)],
);

/* ------------------------------------------------------------------ */
/* Parcerias (CRM interno de empresas, institutos e associações)       */
/* ------------------------------------------------------------------ */

export const partnerCompany = pgTable(
  "partner_company",
  {
    id: id(),
    name: text("name").notNull(),
    /** company | institute | association */
    kind: text("kind").notNull().default("company"),
    sector: text("sector"),
    website: text("website"),
    contactName: text("contact_name"),
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    /** prospect | contacted | negotiating | confirmed | declined | inactive */
    stage: text("stage").notNull().default("prospect"),
    ownerId: text("owner_id").references(() => user.id, { onDelete: "set null" }),
    nextStep: text("next_step"),
    nextStepAt: timestamp("next_step_at", { withTimezone: true }),
    /** Valor esperado/acordado em cêntimos. */
    valueCents: integer("value_cents"),
    season: text("season"), // ex.: "2026/27"
    notes: text("notes"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("partner_company_stage_idx").on(t.stage)],
);

export const partnerCommunication = pgTable(
  "partner_communication",
  {
    id: id(),
    companyId: uuid("company_id").notNull().references(() => partnerCompany.id, { onDelete: "cascade" }),
    /** email | phone | whatsapp | meeting | other */
    channel: text("channel").notNull().default("email"),
    /** out = nós → empresa, in = empresa → nós */
    direction: text("direction").notNull().default("out"),
    summary: text("summary").notNull(),
    /** Projeto/área em nome do qual se falou (ex.: Invictus). */
    onBehalfOf: text("on_behalf_of"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("partner_comm_company_idx").on(t.companyId), index("partner_comm_when_idx").on(t.occurredAt)],
);

export const partnerTask = pgTable(
  "partner_task",
  {
    id: id(),
    companyId: uuid("company_id").references(() => partnerCompany.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    assigneeId: text("assignee_id").references(() => user.id, { onDelete: "set null" }),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("partner_task_assignee_idx").on(t.assigneeId)],
);

/** O que a equipa precisa (material, serviços, dinheiro) e que se procura junto de parceiros. */
export const partnerNeed = pgTable("partner_need", {
  id: id(),
  title: text("title").notNull(),
  description: text("description"),
  /** Departamento/projeto que precisa. */
  area: text("area"),
  /** low | medium | high */
  priority: text("priority").notNull().default("medium"),
  /** open | in_progress | covered */
  status: text("status").notNull().default("open"),
  /** Parceiro que poderá cobrir. */
  companyId: uuid("company_id").references(() => partnerCompany.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
