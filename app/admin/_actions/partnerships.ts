"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { lisbonToDate, lisbonToDateStrict } from "@/lib/interviews/lisbon-time";
import { guarded, idSchema } from "../_lib/action";

const W = "partnerships:write" as const;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "Texto demasiado longo")
    .nullish()
    .transform((v) => (v ? v : null));
const dayStr = z
  .string()
  .trim()
  .nullish()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? lisbonToDate(v, "12:00") : null;
    if (!d || Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Data inválida" });
      return z.NEVER;
    }
    return d;
  });
const email = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.string().email().safeParse(v).success, "Email inválido");
const website = text(300).transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v));

const STAGES = ["prospect", "contacted", "negotiating", "confirmed", "declined", "inactive"] as const;
const KINDS = ["company", "institute", "association"] as const;

/* ---------------------------- Empresas ---------------------------- */

const companyInput = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, "Indica o nome").max(160),
  kind: z.enum(KINDS),
  sector: text(120),
  website,
  contactName: text(160),
  contactEmail: email,
  contactPhone: text(40),
  stage: z.enum(STAGES),
  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),
  nextStep: text(300),
  nextStepAt: dayStr,
  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),
  season: text(20),
  notes: text(4000),
});
export type CompanyInput = z.input<typeof companyInput>;

export async function saveCompany(data: CompanyInput) {
  return guarded(W, async () => {
    const { id, valueEuros, ...v } = companyInput.parse(data);
    const values = { ...v, valueCents: valueEuros };
    if (id) {
      await db.update(schema.partnerCompany).set({ ...values, updatedAt: new Date() }).where(eq(schema.partnerCompany.id, id));
      return { id };
    }
    const [row] = await db.insert(schema.partnerCompany).values(values).returning({ id: schema.partnerCompany.id });
    return { id: row.id };
  });
}

export async function setCompanyStage(id: string, stage: string) {
  return guarded(W, async () => {
    await db
      .update(schema.partnerCompany)
      .set({ stage: z.enum(STAGES).parse(stage), updatedAt: new Date() })
      .where(eq(schema.partnerCompany.id, idSchema.parse(id)));
  });
}

export async function archiveCompany(id: string, archived: boolean) {
  return guarded(W, async () => {
    await db
      .update(schema.partnerCompany)
      .set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() })
      .where(eq(schema.partnerCompany.id, idSchema.parse(id)));
  });
}

export async function deleteCompany(id: string) {
  return guarded(W, async () => {
    await db.delete(schema.partnerCompany).where(eq(schema.partnerCompany.id, idSchema.parse(id)));
  });
}

const importRow = z.object({
  name: z.string().trim().min(1).max(160),
  kind: z.string().trim().max(60),
  sector: z.string().trim().max(120),
  website: z.string().trim().max(300),
  contactName: z.string().trim().max(160),
  contactEmail: z.string().trim().max(200),
  contactPhone: z.string().trim().max(40),
  stage: z.string().trim().max(60),
  ownerEmail: z.string().trim().max(200),
  value: z.string().trim().max(40),
  season: z.string().trim().max(20),
  notes: z.string().trim().max(4000),
});
export type CompanyImportRow = z.input<typeof importRow>;

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const STAGE_ALIASES: Record<string, (typeof STAGES)[number]> = {
  prospect: "prospect", prospecao: "prospect", prospeccao: "prospect",
  contacted: "contacted", contactado: "contacted", contactada: "contacted",
  negotiating: "negotiating", "em negociacao": "negotiating", negociacao: "negotiating",
  confirmed: "confirmed", confirmado: "confirmed", confirmada: "confirmed", parceiro: "confirmed",
  declined: "declined", recusado: "declined", recusada: "declined",
  inactive: "inactive", inativo: "inactive", inativa: "inactive",
};
const KIND_ALIASES: Record<string, (typeof KINDS)[number]> = {
  company: "company", empresa: "company",
  institute: "institute", instituto: "institute", universidade: "institute",
  association: "association", associacao: "association",
};

/** Aceita "1500", "1.500,50 €", "1,500.50". Devolve cêntimos ou null. */
function parseValue(raw: string): number | null {
  let s = raw.replace(/[^\d.,-]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(","), lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else if (lastDot > lastComma && lastComma >= 0) s = s.replace(/,/g, "");
  else if (lastComma >= 0) s = s.replace(",", ".");
  else if ((s.match(/\./g) ?? []).length > 1) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n < 100_000_000 ? Math.round(n * 100) : null;
}

export async function importCompanies(rows: CompanyImportRow[]) {
  return guarded(W, async () => {
    const list = z.array(importRow).min(1, "O ficheiro não tem linhas").max(500, "Máximo de 500 linhas por importação").parse(rows);
    const [users, existing] = await Promise.all([
      db.select({ id: schema.user.id, email: schema.user.email }).from(schema.user).where(eq(schema.user.approvalStatus, "APPROVED")),
      db.select({ name: schema.partnerCompany.name }).from(schema.partnerCompany),
    ]);
    const byEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.id]));
    const seen = new Set(existing.map((e) => norm(e.name)));
    const values: (typeof schema.partnerCompany.$inferInsert)[] = [];
    let skipped = 0, unknownOwner = 0, unknownStage = 0;
    for (const r of list) {
      const key = norm(r.name);
      if (seen.has(key)) {
        skipped++;
        continue;
      }
      seen.add(key);
      const stage = r.stage ? STAGE_ALIASES[norm(r.stage)] : "prospect";
      if (!stage) unknownStage++;
      const ownerId = r.ownerEmail ? (byEmail.get(r.ownerEmail.toLowerCase()) ?? null) : null;
      if (r.ownerEmail && !ownerId) unknownOwner++;
      const site = r.website && !/^https?:\/\//i.test(r.website) ? `https://${r.website}` : r.website;
      values.push({
        name: r.name,
        kind: KIND_ALIASES[norm(r.kind)] ?? "company",
        sector: r.sector || null,
        website: site || null,
        contactName: r.contactName || null,
        contactEmail: z.string().email().safeParse(r.contactEmail).success ? r.contactEmail : null,
        contactPhone: r.contactPhone || null,
        stage: stage ?? "prospect",
        ownerId,
        valueCents: r.value ? parseValue(r.value) : null,
        season: r.season || null,
        notes: r.notes || null,
      });
    }
    for (let i = 0; i < values.length; i += 100) await db.insert(schema.partnerCompany).values(values.slice(i, i + 100));
    return { created: values.length, skipped, unknownOwner, unknownStage };
  });
}

/* --------------------------- Comunicação --------------------------- */

const commInput = z.object({
  id: idSchema.optional(),
  companyId: idSchema,
  channel: z.enum(["email", "phone", "whatsapp", "meeting", "other"]),
  direction: z.enum(["out", "in"]),
  summary: z.string().trim().min(1, "Escreve um resumo").max(4000),
  onBehalfOf: text(120),
  /** "YYYY-MM-DDTHH:mm" em hora de Lisboa */
  occurredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Data inválida"),
});
export type CommInput = z.input<typeof commInput>;

export async function saveCommunication(data: CommInput) {
  return guarded(W, async () => {
    const { id, occurredAt, ...v } = commInput.parse(data);
    const when = lisbonToDateStrict(occurredAt.slice(0, 10), occurredAt.slice(11)) ?? lisbonToDate(occurredAt.slice(0, 10), occurredAt.slice(11));
    if (Number.isNaN(when.getTime())) throw new z.ZodError([{ code: "custom", path: [], message: "Data inválida" }]);
    if (id) await db.update(schema.partnerCommunication).set({ ...v, occurredAt: when }).where(eq(schema.partnerCommunication.id, id));
    else {
      const session = await getSession();
      await db.insert(schema.partnerCommunication).values({ ...v, occurredAt: when, authorId: session?.user.id ?? null });
    }
  });
}

export async function deleteCommunication(id: string) {
  return guarded(W, async () => {
    await db.delete(schema.partnerCommunication).where(eq(schema.partnerCommunication.id, idSchema.parse(id)));
  });
}

/* ----------------------------- Tarefas ----------------------------- */

const taskInput = z.object({
  id: idSchema.optional(),
  title: z.string().trim().min(1, "Indica a tarefa").max(300),
  companyId: idSchema.nullish().transform((v) => v ?? null),
  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),
  dueAt: dayStr,
});
export type TaskInput = z.input<typeof taskInput>;

export async function saveTask(data: TaskInput) {
  return guarded(W, async () => {
    const { id, ...v } = taskInput.parse(data);
    // ao escolher uma conta, o nome livre (importado) deixa de ser necessário
    const row = v.assigneeId ? { ...v, assigneeName: null } : v;
    if (id) await db.update(schema.partnerTask).set(row).where(eq(schema.partnerTask.id, id));
    else await db.insert(schema.partnerTask).values(row);
  });
}

export async function setTaskDone(id: string, done: boolean) {
  return guarded(W, async () => {
    await db
      .update(schema.partnerTask)
      .set({ doneAt: done ? new Date() : null, status: done ? "done" : "todo" })
      .where(eq(schema.partnerTask.id, idSchema.parse(id)));
  });
}

export async function deleteTask(id: string) {
  return guarded(W, async () => {
    await db.delete(schema.partnerTask).where(eq(schema.partnerTask.id, idSchema.parse(id)));
  });
}

/* --------------------------- Necessidades --------------------------- */

const needInput = z.object({
  id: idSchema.optional(),
  title: z.string().trim().min(1, "Indica o título").max(200),
  description: text(2000),
  area: text(120),
  priority: z.enum(["low", "medium", "high", "critical"]),
  status: z.enum(["open", "in_progress", "covered"]),
  companyId: idSchema.nullish().transform((v) => v ?? null),
});
export type NeedInput = z.input<typeof needInput>;

export async function saveNeed(data: NeedInput) {
  return guarded(W, async () => {
    const { id, ...v } = needInput.parse(data);
    if (id) await db.update(schema.partnerNeed).set({ ...v, updatedAt: new Date() }).where(eq(schema.partnerNeed.id, id));
    else await db.insert(schema.partnerNeed).values(v);
  });
}

export async function deleteNeed(id: string) {
  return guarded(W, async () => {
    await db.delete(schema.partnerNeed).where(eq(schema.partnerNeed.id, idSchema.parse(id)));
  });
}

/* ------------------------- Modelos de email ------------------------- */

const templateInput = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, "Indica o nome").max(160),
  locale: z.enum(["pt", "en"]),
  category: text(80),
  subject: z.string().trim().min(1, "Indica o assunto").max(300),
  body: z.string().trim().min(1, "Escreve o corpo do email").max(10000),
});
export type TemplateInput = z.input<typeof templateInput>;

export async function saveTemplate(data: TemplateInput) {
  return guarded(W, async () => {
    const { id, ...v } = templateInput.parse(data);
    if (id) await db.update(schema.partnerEmailTemplate).set({ ...v, updatedAt: new Date() }).where(eq(schema.partnerEmailTemplate.id, id));
    else await db.insert(schema.partnerEmailTemplate).values({ ...v, position: 999 });
  });
}

export async function deleteTemplate(id: string) {
  return guarded(W, async () => {
    await db.delete(schema.partnerEmailTemplate).where(eq(schema.partnerEmailTemplate.id, idSchema.parse(id)));
  });
}
