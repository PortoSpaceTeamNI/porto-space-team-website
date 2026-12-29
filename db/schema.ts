import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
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

export const roleEnum = pgEnum("role", ["owner", "admin", "recruiter", "editor", "viewer", "member", "inventory", "google"]);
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

/** Tokens pessoais para ligar o Claude (MCP) ao site. Guarda-se só o hash SHA-256. */
export const mcpToken = pgTable("mcp_token", {
  id: id(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  prefix: text("prefix").notNull(),
  hash: text("hash").notNull().unique(),
  createdAt: createdAt(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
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
    /** Texto longo mostrado só no formulário de candidatura (o `description` é o curto do site). Vazio → usa `description`. */
    applyDescription: jsonb("apply_description").$type<Localized>(),
    /** «O que procuramos» no formulário de candidatura (uma linha por item). */
    applyRequirements: jsonb("apply_requirements").$type<Localized[]>().notNull().default([]),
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
  /** Origem: "site" (formulário público) ou "admin" (adicionado no painel) */
  source: text("source").notNull().default("site"),
  /** Duplo consentimento: só recebe edições depois de confirmar o email (admin = confirmado logo) */
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  subscribedAt: timestamp("subscribed_at", { withTimezone: true }).notNull().defaultNow(),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
});

export const newsletter = pgTable("newsletter", {
  id: id(),
  /** Número da edição (#1, #2…), atribuído ao criar */
  number: integer("number").notNull().unique(),
  title: jsonb("title").$type<Localized>().notNull(),
  pdfUrl: text("pdf_url").notNull(),
  /** Imagem de pré-visualização (1.ª página) para os cartões do site */
  previewUrl: text("preview_url"),
  /** Meses a que a edição se refere (1–12), para as etiquetas */
  months: jsonb("months").$type<number[]>().notNull().default([]),
  /** Arquivada (ao remover o ano letivo): sai do site e só pode ser apagada a partir daqui */
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  sentCount: integer("sent_count").notNull().default(0),
  createdAt: createdAt(),
});

/** Fila de envio das newsletters (o plano do Resend limita os emails por dia: sai um lote por dia). */
export const newsletterQueue = pgTable(
  "newsletter_queue",
  {
    id: id(),
    newsletterId: uuid("newsletter_id").notNull().references(() => newsletter.id, { onDelete: "cascade" }),
    subscriberId: uuid("subscriber_id").notNull().references(() => newsletterSubscriber.id, { onDelete: "cascade" }),
    /** Se preenchido, é um reenvio forçado (muda a chave anti-duplicado) */
    resendTag: text("resend_tag"),
    /** pending | sent | failed */
    status: text("status").notNull().default("pending"),
    error: text("error"),
    createdAt: createdAt(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (t) => [
    index("newsletter_queue_status_idx").on(t.status, t.createdAt),
    uniqueIndex("newsletter_queue_pending_idx").on(t.newsletterId, t.subscriberId).where(sql`${t.status} = 'pending'`),
  ],
);

/* ------------------------------------------------------------------ */
/* Conteúdo do site (editável no admin)                                */
/* ------------------------------------------------------------------ */

export const sponsorCategory = pgTable("sponsor_category", {
  id: id(),
  name: jsonb("name").$type<Localized>().notNull(),
  /** Escalão: 1 = maior destaque */
  tier: integer("tier").notNull().default(1),
  position: integer("position").notNull().default(0),
  /** Anos letivos em que este tipo não se usa (o olho no admin): nesses anos a secção não aparece no site. */
  hiddenYears: text("hidden_years").array().notNull().default(sql`'{}'::text[]`),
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
    /** Ano letivo, ex.: "2026/27". O site mostra só o ano escolhido no admin (site_setting sponsor_years). */
    year: text("year").notNull(),
    position: integer("position").notNull().default(0),
    visible: boolean("visible").notNull().default(true),
    /** Mostrar na faixa de patrocinadores da página inicial */
    showOnHome: boolean("show_on_home").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("sponsor_cat_idx").on(t.categoryId, t.position), index("sponsor_year_idx").on(t.year)],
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
    .$type<{ url: string; type: "image" | "video"; alt: Localized; caption?: Localized; subcaption?: Localized }[]>()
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
  /** Contador decrescente: só aparece se isto estiver preenchido (data para a qual contar) */
  countdownAt: timestamp("countdown_at", { withTimezone: true }),
  /** Arquivada: sai do site público mas não é apagada */
  archivedAt: timestamp("archived_at", { withTimezone: true }),
});

/** Eventos em que a equipa participa (bootcamps, feiras, workshops…). Separado das competições. */
export const event = pgTable("event", {
  id: id(),
  title: jsonb("title").$type<Localized>().notNull(),
  description: jsonb("description").$type<Localized>().notNull(),
  location: text("location"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  url: text("url"),
  coverUrl: text("cover_url"),
  visible: boolean("visible").notNull().default(true),
  /** Contador decrescente: só aparece se isto estiver preenchido */
  countdownAt: timestamp("countdown_at", { withTimezone: true }),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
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
  /** Ficha de associado (PDF) no Blob PRIVADO; só quem gere a equipa a vê (via /admin/file/membership/...). */
  membershipFormPath: text("membership_form_path"),
  membershipFormName: text("membership_form_name"),
  membershipFormAt: timestamp("membership_form_at", { withTimezone: true }),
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

/**
 * Fila geral de emails (limite diário do Resend): quando já se atingiu o limite das últimas 24 h,
 * o email fica aqui (já renderizado) e sai assim que houver quota. Nada se perde.
 */
export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: id(),
    to: text("to").notNull(),
    template: text("template").notNull(),
    subject: text("subject").notNull(),
    html: text("html").notNull(),
    text: text("text").notNull(),
    replyTo: text("reply_to"),
    headers: jsonb("headers").$type<Record<string, string>>(),
    dedupeKey: text("dedupe_key"),
    applicationId: uuid("application_id").references(() => application.id, { onDelete: "set null" }),
    /** pending | sent | failed */
    status: text("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    error: text("error"),
    createdAt: createdAt(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (t) => [
    index("email_outbox_status_idx").on(t.status, t.createdAt),
    uniqueIndex("email_outbox_dedupe_idx").on(t.dedupeKey).where(sql`${t.dedupeKey} is not null and ${t.status} = 'pending'`),
  ],
);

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
    /** Responsável escolhido na Equipa, quando não tem conta neste site. */
    ownerName: text("owner_name"),
    nextStep: text("next_step"),
    nextStepAt: timestamp("next_step_at", { withTimezone: true }),
    /** Valor esperado/acordado em cêntimos. */
    valueCents: integer("value_cents"),
    season: text("season"), // ex.: "2026/27"
    notes: text("notes"),
    /** Etiquetas livres (ex.: Renovar, Sem resposta). */
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    /** De onde veio a entidade (lista, importação, contacto direto…). */
    origin: text("origin"),
    /** Cidade / região. */
    city: text("city"),
    /** Sobre a entidade / porquê procurá-la. */
    about: text("about"),
    lastContactAt: timestamp("last_contact_at", { withTimezone: true }),
    /** Identificador da ferramenta de operações anterior (para importar sem duplicar). */
    legacyId: text("legacy_id"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("partner_company_stage_idx").on(t.stage), uniqueIndex("partner_company_legacy_idx").on(t.legacyId)],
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
    /** Nome de quem registou, quando não é uma conta deste site (histórico importado). */
    authorName: text("author_name"),
    /** comm = comunicação com a empresa; phase = mudança de fase no pipeline. */
    kind: text("kind").notNull().default("comm"),
    legacyId: text("legacy_id"),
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
    /** Responsável quando não tem conta neste site. */
    assigneeName: text("assignee_name"),
    /** todo | doing | done */
    status: text("status").notNull().default("todo"),
    /** low | medium | high | critical */
    priority: text("priority").notNull().default("medium"),
    notes: text("notes"),
    createdByName: text("created_by_name"),
    /** Nº do ticket (referência curta usada pela equipa). */
    number: integer("number"),
    legacyId: text("legacy_id"),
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
  /** Projeto (invictus3, icarus2…). */
  project: text("project"),
  /** material | servico | software | financeiro | … */
  supportKind: text("support_kind"),
  quantity: text("quantity"),
  estimatedCents: integer("estimated_cents"),
  dueAt: timestamp("due_at", { withTimezone: true }),
  requestedBy: text("requested_by"),
  /** Quem a registou no site (nome da conta, posto pelo servidor ao criar). */
  createdByName: text("created_by_name"),
  notes: text("notes"),
  position: integer("position").notNull().default(0),
  /** Nº do ticket (referência curta usada pela equipa). */
  number: integer("number"),
  legacyId: text("legacy_id"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Pessoas de contacto de uma entidade (uma entidade pode ter várias). */
export const partnerContact = pgTable(
  "partner_contact",
  {
    id: id(),
    companyId: uuid("company_id").notNull().references(() => partnerCompany.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role"),
    email: text("email"),
    phone: text("phone"),
    linkedin: text("linkedin"),
    notes: text("notes"),
    position: integer("position").notNull().default(0),
    legacyId: text("legacy_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("partner_contact_company_idx").on(t.companyId)],
);

/** Um patrocínio/apoio de uma entidade a um projeto: fase, patamar, o que dão, valores, próximo passo. */
export const partnerSponsorship = pgTable(
  "partner_sponsorship",
  {
    id: id(),
    companyId: uuid("company_id").notNull().references(() => partnerCompany.id, { onDelete: "cascade" }),
    /** invictus2 | invictus3 | icarus1 | icarus2 | sala | geral (ver configuração) */
    project: text("project").notNull().default("geral"),
    /** prospeccao | contactado | conversa | proposta | negociacao | parceiro | pausa | perdido */
    phase: text("phase").notNull().default("prospeccao"),
    /** Patamar (diamante, ouro, prata, bronze, white, software, institucional…). */
    tier: text("tier"),
    departments: text("departments").array().notNull().default(sql`'{}'::text[]`),
    /** material | servico | financeiro | mentoria | software | logistica | institucional */
    supportKinds: text("support_kinds").array().notNull().default(sql`'{}'::text[]`),
    offering: text("offering"),
    askedCents: integer("asked_cents"),
    cashCents: integer("cash_cents"),
    inKindCents: integer("in_kind_cents"),
    ownerName: text("owner_name"),
    nextStep: text("next_step"),
    nextStepAt: timestamp("next_step_at", { withTimezone: true }),
    notes: text("notes"),
    declinedReason: text("declined_reason"),
    /** Dado ainda por confirmar com a entidade. */
    toConfirm: boolean("to_confirm").notNull().default(false),
    legacyId: text("legacy_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("partner_sponsorship_company_idx").on(t.companyId),
    index("partner_sponsorship_phase_idx").on(t.phase),
    // uma empresa tem no máximo um apoio por projeto
    uniqueIndex("partner_sponsorship_company_project_idx").on(t.companyId, t.project),
  ],
);

/** Contrapartidas prometidas a um parceiro (post, logótipo, relatório…). */
export const partnerCounterpart = pgTable(
  "partner_counterpart",
  {
    id: id(),
    companyId: uuid("company_id").notNull().references(() => partnerCompany.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    category: text("category"),
    project: text("project"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    ownerName: text("owner_name"),
    deliveryNote: text("delivery_note"),
    note: text("note"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    legacyId: text("legacy_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("partner_counterpart_company_idx").on(t.companyId)],
);

/** Modelos de email para contactar entidades (com {empresa}, {contacto}, {projeto}…). */
export const partnerEmailTemplate = pgTable("partner_email_template", {
  id: id(),
  name: text("name").notNull(),
  locale: text("locale").notNull().default("pt"),
  category: text("category"),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  position: integer("position").notNull().default(0),
  legacyId: text("legacy_id"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* INVENTARIUS (inv_*): inventário autónomo em /inventory               */
/* Domínio em lib/inventory. Utilizadores = tabela `user`; departamentos */
/* = tabela `department` (o projeto deriva do prefixo do slug).         */
/* ------------------------------------------------------------------ */

const invId = () => integer("id").primaryKey().generatedByDefaultAsIdentity();
/** Quantidades com 3 casas decimais (metros, gramas…). */
const qty = (name: string) => numeric(name, { precision: 14, scale: 3, mode: "number" });

export const invKindEnum = pgEnum("inv_kind", ["consumable", "tool", "hazmat", "flight_hw"]);
export const invCountStateEnum = pgEnum("inv_count_state", ["exact", "approx", "uncounted"]);
export const invAssetStatusEnum = pgEnum("inv_asset_status", ["available", "on_loan", "broken", "in_repair", "retired"]);
export const invMovementKindEnum = pgEnum("inv_movement_kind", [
  "receive",
  "take",
  "return",
  "move",
  "adjust",
  "write_off",
  "borrow",
  "give_back",
  "asset_create",
  "asset_update",
  "reserve",
  "unreserve",
]);
export const invSymbologyEnum = pgEnum("inv_symbology", ["datamatrix", "qr", "code128"]);
export const invPrintStatusEnum = pgEnum("inv_print_status", ["queued", "printing", "done", "failed", "cancelled"]);

/** Projetos (INVICTUS, ICARUS). Os departamentos são os da tabela `department`. */
export const invProject = pgTable("inv_project", {
  id: invId(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
});

/** Departamentos a que cada pessoa diz pertencer (perfil); define quem edita o quê. */
export const invUserDepartment = pgTable(
  "inv_user_department",
  {
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    departmentId: uuid("department_id").notNull().references(() => department.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.departmentId] })],
);

/** Código L<id>. Árvore de qualquer profundidade. */
export const invLocation = pgTable(
  "inv_location",
  {
    id: invId(),
    parentId: integer("parent_id").references((): AnyPgColumn => invLocation.id),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    version: integer("version").notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [index("inv_location_parent_idx").on(t.parentId)],
);

export const invCategory = pgTable(
  "inv_category",
  {
    id: invId(),
    parentId: integer("parent_id").references((): AnyPgColumn => invCategory.id),
    name: text("name").notNull(),
    version: integer("version").notNull().default(1),
  },
  (t) => [index("inv_category_parent_idx").on(t.parentId)],
);

/** Código I<id>. Equipa = ambos os donos NULL. */
export const invItem = pgTable(
  "inv_item",
  {
    id: invId(),
    name: text("name").notNull(),
    kind: invKindEnum("kind").notNull(),
    categoryId: integer("category_id").references(() => invCategory.id),
    description: text("description").notNull().default(""),
    manufacturer: text("manufacturer").notNull().default(""),
    mpn: text("mpn").notNull().default(""),
    package: text("package").notNull().default(""),
    supplierUrl: text("supplier_url").notNull().default(""),
    datasheetUrl: text("datasheet_url").notNull().default(""),
    unit: text("unit").notNull().default("pcs"),
    minStock: qty("min_stock"),
    photoUrl: text("photo_url").notNull().default(""),
    hazardClass: text("hazard_class").notNull().default(""),
    storageNotes: text("storage_notes").notNull().default(""),
    /** Texto curto nas etiquetas, em vez do nome. */
    labelText: text("label_text").notNull().default(""),
    ownerProjectId: integer("owner_project_id").references(() => invProject.id),
    ownerDepartmentId: uuid("owner_department_id").references(() => department.id),
    version: integer("version").notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("inv_item_category_idx").on(t.categoryId),
    index("inv_item_name_idx").on(t.name),
    check("inv_item_one_owner", sql`${t.ownerProjectId} IS NULL OR ${t.ownerDepartmentId} IS NULL`),
  ],
);

/** Código S<id>. Quantidade de um item num sítio (opcionalmente lote + validade). */
export const invStock = pgTable(
  "inv_stock",
  {
    id: invId(),
    itemId: integer("item_id").notNull().references(() => invItem.id, { onDelete: "cascade" }),
    locationId: integer("location_id").notNull().references(() => invLocation.id),
    quantity: qty("quantity").notNull().default(0),
    countState: invCountStateEnum("count_state").notNull().default("exact"),
    lot: text("lot").notNull().default(""),
    expiresOn: date("expires_on", { mode: "string" }),
    ownerProjectId: integer("owner_project_id").references(() => invProject.id),
    ownerDepartmentId: uuid("owner_department_id").references(() => department.id),
    version: integer("version").notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("inv_stock_item_idx").on(t.itemId),
    index("inv_stock_location_idx").on(t.locationId),
    check("inv_stock_qty_nonneg", sql`${t.quantity} >= 0`),
    check("inv_stock_one_owner", sql`${t.ownerProjectId} IS NULL OR ${t.ownerDepartmentId} IS NULL`),
  ],
);

/** Código A<id>. Uma unidade física (ferramenta, hardware de voo), emprestável. */
export const invAsset = pgTable(
  "inv_asset",
  {
    id: invId(),
    itemId: integer("item_id").notNull().references(() => invItem.id, { onDelete: "cascade" }),
    serial: text("serial").notNull().default(""),
    locationId: integer("location_id").references(() => invLocation.id),
    condition: text("condition").notNull().default(""),
    status: invAssetStatusEnum("status").notNull().default("available"),
    notes: text("notes").notNull().default(""),
    ownerProjectId: integer("owner_project_id").references(() => invProject.id),
    ownerDepartmentId: uuid("owner_department_id").references(() => department.id),
    version: integer("version").notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("inv_asset_item_idx").on(t.itemId),
    index("inv_asset_location_idx").on(t.locationId),
    check("inv_asset_one_owner", sql`${t.ownerProjectId} IS NULL OR ${t.ownerDepartmentId} IS NULL`),
  ],
);

export const invLoan = pgTable(
  "inv_loan",
  {
    id: invId(),
    assetId: integer("asset_id").notNull().references(() => invAsset.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    projectId: integer("project_id").references(() => invProject.id),
    departmentId: uuid("department_id").references(() => department.id),
    takenAt: timestamp("taken_at", { withTimezone: true }).notNull().defaultNow(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    note: text("note").notNull().default(""),
  },
  (t) => [
    // um empréstimo aberto por unidade
    uniqueIndex("inv_loan_one_open_per_asset").on(t.assetId).where(sql`${t.returnedAt} IS NULL`),
    index("inv_loan_user_idx").on(t.userId),
  ],
);

/** "Isto já está destinado a algo": parte de um lote ou uma unidade inteira. Ativa de `starts_on` (vazio = desde já) até libertada/gasta/expirada. */
export const invReservation = pgTable(
  "inv_reservation",
  {
    id: invId(),
    itemId: integer("item_id").notNull().references(() => invItem.id, { onDelete: "cascade" }),
    stockId: integer("stock_id").references(() => invStock.id, { onDelete: "cascade" }),
    assetId: integer("asset_id").references(() => invAsset.id, { onDelete: "cascade" }),
    quantity: qty("quantity").notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    projectId: integer("project_id").references(() => invProject.id),
    departmentId: uuid("department_id").references(() => department.id),
    note: text("note").notNull(),
    startsOn: date("starts_on", { mode: "string" }),
    until: date("until", { mode: "string" }),
    createdAt: createdAt(),
    releasedAt: timestamp("released_at", { withTimezone: true }),
  },
  (t) => [
    index("inv_reservation_stock_idx").on(t.stockId).where(sql`${t.releasedAt} IS NULL`),
    index("inv_reservation_asset_idx").on(t.assetId).where(sql`${t.releasedAt} IS NULL`),
    index("inv_reservation_item_idx").on(t.itemId).where(sql`${t.releasedAt} IS NULL`),
    check("inv_reservation_dates", sql`${t.startsOn} <= ${t.until}`),
    check("inv_reservation_qty_nonneg", sql`${t.quantity} >= 0`),
    check("inv_reservation_stock_xor_asset", sql`(${t.stockId} IS NULL) <> (${t.assetId} IS NULL)`),
  ],
);

/** Registo de auditoria (só acrescenta). `quantity` com sinal. */
export const invMovement = pgTable(
  "inv_movement",
  {
    id: invId(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    kind: invMovementKindEnum("kind").notNull(),
    itemId: integer("item_id").notNull().references(() => invItem.id, { onDelete: "cascade" }),
    stockId: integer("stock_id").references(() => invStock.id, { onDelete: "set null" }),
    assetId: integer("asset_id").references(() => invAsset.id, { onDelete: "set null" }),
    fromLocationId: integer("from_location_id").references(() => invLocation.id, { onDelete: "set null" }),
    toLocationId: integer("to_location_id").references(() => invLocation.id, { onDelete: "set null" }),
    quantity: qty("quantity").notNull().default(0),
    projectId: integer("project_id").references(() => invProject.id),
    departmentId: uuid("department_id").references(() => department.id),
    note: text("note").notNull().default(""),
    reservationId: integer("reservation_id").references(() => invReservation.id, { onDelete: "set null" }),
  },
  (t) => [index("inv_movement_item_idx").on(t.itemId, t.at), index("inv_movement_at_idx").on(t.at)],
);

/**
 * Histórico do inventário (só acrescenta): quem fez o quê. Guarda nome, email e tipo de conta como texto e não
 * depende do artigo nem da conta, por isso fica mesmo que um deles seja apagado. Ver lib/inventory/history.ts.
 */
export const invLog = pgTable(
  "inv_log",
  {
    id: invId(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    userName: text("user_name").notNull(),
    userEmail: text("user_email").notNull(),
    /** site | inventory | google | guest (nomes escolhidos no antigo QR) */
    account: text("account").notNull(),
    /** ex.: item.create, stock.take, loan.borrow */
    action: text("action").notNull(),
    /** Para a ligação: item | stock | asset | location | map (vazio = sem página) */
    entity: text("entity").notNull().default(""),
    entityId: integer("entity_id"),
    label: text("label").notNull().default(""),
    details: text("details").notNull().default(""),
  },
  (t) => [index("inv_log_at_idx").on(t.at)],
);

export type InvMapShape = {
  id: string;
  label: string;
  kind: "storage" | "furniture" | "fixture";
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Código que a forma representa: L12, I5, S40, A7 ou C3 (categoria). "" = nada. */
  link: string;
};

/** Plantas de salas, em centímetros. As formas são dados editados na app. */
export const invRoomMap = pgTable("inv_room_map", {
  id: invId(),
  name: text("name").notNull(),
  locationId: integer("location_id").references(() => invLocation.id, { onDelete: "set null" }),
  width: qty("width").notNull(),
  height: qty("height").notNull(),
  shapes: jsonb("shapes").$type<InvMapShape[]>().notNull().default([]),
  version: integer("version").notNull().default(1),
  updatedAt: updatedAt(),
});

export const invPrintJob = pgTable(
  "inv_print_job",
  {
    id: invId(),
    createdAt: createdAt(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    code: text("code").notNull(),
    symbology: invSymbologyEnum("symbology").notNull().default("qr"),
    caption: text("caption").notNull().default(""),
    status: invPrintStatusEnum("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    error: text("error").notNull().default(""),
    printedAt: timestamp("printed_at", { withTimezone: true }),
  },
  (t) => [index("inv_print_job_status_idx").on(t.status, t.id)],
);

export type InvProject = typeof invProject.$inferSelect;
export type InvLocation = typeof invLocation.$inferSelect;
export type InvCategory = typeof invCategory.$inferSelect;
export type InvItem = typeof invItem.$inferSelect;
export type InvStock = typeof invStock.$inferSelect;
export type InvAsset = typeof invAsset.$inferSelect;
export type InvLoan = typeof invLoan.$inferSelect;
export type InvReservation = typeof invReservation.$inferSelect;
export type InvMovement = typeof invMovement.$inferSelect;
export type InvRoomMap = typeof invRoomMap.$inferSelect;
export type InvPrintJob = typeof invPrintJob.$inferSelect;
export type InvKind = (typeof invKindEnum.enumValues)[number];
export type InvCountState = (typeof invCountStateEnum.enumValues)[number];
export type InvAssetStatus = (typeof invAssetStatusEnum.enumValues)[number];
export type InvMovementKind = (typeof invMovementKindEnum.enumValues)[number];
