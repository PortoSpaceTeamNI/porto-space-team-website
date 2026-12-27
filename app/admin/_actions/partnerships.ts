"use server";

import { and, asc, eq, isNull, lt, max, ne, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { lisbonToDate, lisbonToDateStrict } from "@/lib/interviews/lisbon-time";
import { guarded, idSchema } from "../_lib/action";

const W = "partnerships:write" as const;

/** Erro com mensagem para mostrar a quem está a usar (os outros erros saem genéricos). */
const fail = (message: string) => new z.ZodError([{ code: "custom", path: [], message }]);

const plain = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

/**
 * Responsáveis são sempre membros da página Equipa: devolve o nome tal como lá está (ignora acentos e maiúsculas).
 * Um nome antigo que já estava guardado pode ficar, para se poder editar o resto do registo.
 */
async function teamName(name: string | null | undefined, stored?: string | null) {
  if (!name || name === stored) return name;
  const members = await db.selectDistinct({ name: schema.teamMember.name }).from(schema.teamMember);
  const hit = members.find((m) => plain(m.name) === plain(name));
  if (!hit) throw fail(`“${name}” não está na página Equipa. Escolhe um membro da lista ou adiciona-o primeiro em Equipa.`);
  return hit.name.trim();
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "Texto demasiado longo")
    .nullish()
    .transform((v) => (v ? v : null));
/** Como `text`, mas omitir o campo deixa o valor guardado como está (não o apaga). */
const optText = (n: number) =>
  z
    .string()
    .trim()
    .max(n, "Texto demasiado longo")
    .nullish()
    .transform((v) => (v === undefined ? undefined : v || null));
const optEuros = z
  .number()
  .min(0, "O valor não pode ser negativo")
  .max(10_000_000, "Valor demasiado alto")
  .nullish()
  .transform((v) => (v == null ? v : Math.round(v * 100)));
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
  /** Responsável sem conta (nome da Equipa). Ignorado se houver conta. */
  ownerName: optText(120),
  nextStep: text(300),
  nextStepAt: dayStr,
  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),
  season: text(20),
  notes: text(4000),
  city: optText(120),
  origin: optText(200),
  about: optText(4000),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});
export type CompanyInput = z.input<typeof companyInput>;

export async function saveCompany(data: CompanyInput) {
  return guarded(W, async () => {
    const { id, valueEuros, ...v } = companyInput.parse(data);
    const [stored] = id ? await db.select({ n: schema.partnerCompany.ownerName }).from(schema.partnerCompany).where(eq(schema.partnerCompany.id, id)).limit(1) : [];
    const values = { ...v, ownerName: v.ownerId ? null : await teamName(v.ownerName, stored?.n), valueCents: valueEuros };
    if (id) {
      await db.update(schema.partnerCompany).set({ ...values, updatedAt: new Date() }).where(eq(schema.partnerCompany.id, id));
      // fase, valor e próximo passo vêm dos apoios; o contacto principal vem da lista de contactos
      await syncCompany(id);
      await syncPrimaryContact(id, false);
      return { id };
    }
    const [row] = await db.insert(schema.partnerCompany).values(values).returning({ id: schema.partnerCompany.id });
    const name = v.contactName ?? v.contactEmail ?? v.contactPhone;
    if (name) await db.insert(schema.partnerContact).values({ companyId: row.id, name, email: v.contactEmail, phone: v.contactPhone });
    return { id: row.id };
  });
}

export async function setCompanyStage(id: string, stage: string) {
  return guarded(W, async () => {
    const [sup] = await db.select({ id: schema.partnerSponsorship.id }).from(schema.partnerSponsorship).where(eq(schema.partnerSponsorship.companyId, idSchema.parse(id))).limit(1);
    if (sup) throw fail("A fase desta empresa vem dos seus apoios. Muda-a no projeto.");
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
    for (let i = 0; i < values.length; i += 100) {
      const made = await db.insert(schema.partnerCompany).values(values.slice(i, i + 100)).returning();
      const contacts = made.flatMap((c) => {
        const name = c.contactName ?? c.contactEmail ?? c.contactPhone;
        return name ? [{ companyId: c.id, name, email: c.contactEmail, phone: c.contactPhone }] : [];
      });
      if (contacts.length) await db.insert(schema.partnerContact).values(contacts);
    }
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
    await db
      .update(schema.partnerCompany)
      .set({ lastContactAt: when })
      .where(and(eq(schema.partnerCompany.id, v.companyId), or(isNull(schema.partnerCompany.lastContactAt), lt(schema.partnerCompany.lastContactAt, when))));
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
  /** Responsável sem conta (nome da equipa). Ignorado se houver conta. */
  assigneeName: optText(120),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  status: z.enum(["todo", "doing"]).optional(),
  notes: optText(4000),
  dueAt: dayStr,
});
export type TaskInput = z.input<typeof taskInput>;

export async function saveTask(data: TaskInput) {
  return guarded(W, async () => {
    const { id, ...v } = taskInput.parse(data);
    // ao escolher uma conta, o nome livre deixa de ser necessário
    const [stored] = id ? await db.select({ n: schema.partnerTask.assigneeName }).from(schema.partnerTask).where(eq(schema.partnerTask.id, id)).limit(1) : [];
    const row: Partial<typeof schema.partnerTask.$inferInsert> & { title: string } = { ...v, assigneeName: v.assigneeId ? null : await teamName(v.assigneeName, stored?.n) };
    if (id) {
      // «Em curso» só se aplica a tarefas abertas; concluir é na caixa de seleção
      const [cur] = await db.select({ doneAt: schema.partnerTask.doneAt }).from(schema.partnerTask).where(eq(schema.partnerTask.id, id)).limit(1);
      if (cur?.doneAt) row.status = "done";
      await db.update(schema.partnerTask).set(row).where(eq(schema.partnerTask.id, id));
    } else {
      const [last] = await db.select({ n: max(schema.partnerTask.number) }).from(schema.partnerTask);
      await db.insert(schema.partnerTask).values({ ...row, number: (last?.n ?? 0) + 1, createdByName: (await getSession())?.user.name ?? null });
    }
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
  project: optText(60),
  supportKind: optText(40),
  quantity: optText(80),
  estimatedEuros: optEuros,
  /** "YYYY-MM-DD"; omitir deixa a data como está */
  dueAt: dayStr.optional(),
  requestedBy: optText(120),
  notes: optText(4000),
});
export type NeedInput = z.input<typeof needInput>;

export async function saveNeed(data: NeedInput) {
  return guarded(W, async () => {
    const { id, estimatedEuros, dueAt, ...rest } = needInput.parse(data);
    const [stored] = id ? await db.select({ n: schema.partnerNeed.requestedBy }).from(schema.partnerNeed).where(eq(schema.partnerNeed.id, id)).limit(1) : [];
    const v = { ...rest, requestedBy: await teamName(rest.requestedBy, stored?.n), estimatedCents: estimatedEuros, dueAt: data.dueAt === undefined ? undefined : dueAt };
    if (id) await db.update(schema.partnerNeed).set({ ...v, updatedAt: new Date() }).where(eq(schema.partnerNeed.id, id));
    else {
      const [last] = await db.select({ n: max(schema.partnerNeed.number) }).from(schema.partnerNeed);
      await db.insert(schema.partnerNeed).values({ ...v, number: (last?.n ?? 0) + 1, createdByName: (await getSession())?.user.name ?? null });
    }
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

/* ----------------- Patrocínios (um apoio por empresa e projeto) ----------------- */

const PHASES = ["prospeccao", "contactado", "conversa", "proposta", "negociacao", "parceiro", "pausa", "perdido"] as const;
const PHASE_NAME: Record<(typeof PHASES)[number], string> = {
  prospeccao: "Prospeção",
  contactado: "Contactado",
  conversa: "Em conversa",
  proposta: "Proposta",
  negociacao: "Negociação",
  parceiro: "Parceiro",
  pausa: "Em pausa",
  perdido: "Perdido",
};
/** Ordem de avanço: a fase da empresa no pipeline é a do apoio mais avançado. */
const PHASE_RANK = ["perdido", "pausa", "prospeccao", "contactado", "conversa", "proposta", "negociacao", "parceiro"];
const PHASE_STAGE: Record<string, string> = {
  parceiro: "confirmed",
  negociacao: "negotiating",
  proposta: "negotiating",
  conversa: "negotiating",
  contactado: "contacted",
  prospeccao: "prospect",
  pausa: "inactive",
  perdido: "declined",
};
const euros = z
  .number()
  .min(0, "O valor não pode ser negativo")
  .max(10_000_000, "Valor demasiado alto")
  .nullish()
  .transform((v) => (v == null ? null : Math.round(v * 100)));
const tags = (max: number) => z.array(z.string().trim().min(1).max(max)).max(20).default([]).transform((a) => Array.from(new Set(a)));

const sponsorshipInput = z.object({
  id: idSchema.optional(),
  companyId: idSchema,
  project: z.string().trim().min(1, "Escolhe o projeto").max(60),
  phase: z.enum(PHASES),
  tier: text(40),
  departments: tags(60),
  supportKinds: tags(40),
  offering: text(2000),
  askedEuros: euros,
  cashEuros: euros,
  inKindEuros: euros,
  ownerName: text(120),
  nextStep: text(300),
  nextStepAt: dayStr,
  notes: text(4000),
  declinedReason: text(300),
  toConfirm: z.boolean().default(false),
});
export type SponsorshipInput = z.input<typeof sponsorshipInput>;

/** A empresa deriva do que tem em cada projeto: fase no pipeline, valor garantido e próximo passo. */
async function syncCompany(companyId: string) {
  const rows = await db.select().from(schema.partnerSponsorship).where(eq(schema.partnerSponsorship.companyId, companyId)).orderBy(asc(schema.partnerSponsorship.createdAt));
  if (!rows.length) return;
  const best = [...rows].sort((a, b) => PHASE_RANK.indexOf(b.phase) - PHASE_RANK.indexOf(a.phase))[0].phase;
  const next = rows.filter((r) => r.nextStep).sort((a, b) => (a.nextStepAt?.getTime() ?? Infinity) - (b.nextStepAt?.getTime() ?? Infinity))[0];
  const guaranteed = rows.reduce((a, r) => a + (r.cashCents ?? 0) + (r.inKindCents ?? 0), 0);
  await db
    .update(schema.partnerCompany)
    .set({ stage: PHASE_STAGE[best] ?? "prospect", valueCents: guaranteed || null, nextStep: next?.nextStep ?? null, nextStepAt: next?.nextStepAt ?? null, updatedAt: new Date() })
    .where(eq(schema.partnerCompany.id, companyId));
}

async function logPhase(companyId: string, project: string, from: string | null, to: string) {
  const session = await getSession();
  const [cfg] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "partner_config")).limit(1);
  const projects = ((cfg?.value ?? {}) as { projects?: { id: string; nome: string }[] }).projects ?? [];
  const label = projects.find((p) => p.id === project)?.nome ?? project;
  const name = (p: string) => PHASE_NAME[p as keyof typeof PHASE_NAME] ?? p;
  await db.insert(schema.partnerCommunication).values({
    companyId,
    kind: "phase",
    channel: "other",
    direction: "out",
    summary: from ? `${label}: ${name(from)} → ${name(to)}` : `${label}: ${name(to)}`,
    onBehalfOf: project,
    authorId: session?.user.id ?? null,
  });
}

export async function saveSponsorship(data: SponsorshipInput) {
  return guarded(W, async () => {
    const { id, askedEuros, cashEuros, inKindEuros, ...v } = sponsorshipInput.parse(data);
    const [stored] = id ? await db.select({ n: schema.partnerSponsorship.ownerName }).from(schema.partnerSponsorship).where(eq(schema.partnerSponsorship.id, id)).limit(1) : [];
    const values = { ...v, ownerName: await teamName(v.ownerName, stored?.n), askedCents: askedEuros, cashCents: cashEuros, inKindCents: inKindEuros };
    const clash = await db
      .select({ id: schema.partnerSponsorship.id })
      .from(schema.partnerSponsorship)
      .where(and(eq(schema.partnerSponsorship.companyId, v.companyId), eq(schema.partnerSponsorship.project, v.project), id ? ne(schema.partnerSponsorship.id, id) : undefined))
      .limit(1);
    if (clash.length) throw fail("Esta empresa já tem um apoio nesse projeto. Edita esse.");
    let before: string | null = null;
    if (id) {
      const [cur] = await db.select().from(schema.partnerSponsorship).where(eq(schema.partnerSponsorship.id, id)).limit(1);
      if (!cur) throw fail("Apoio não encontrado.");
      before = cur.phase;
      await db.update(schema.partnerSponsorship).set({ ...values, updatedAt: new Date() }).where(eq(schema.partnerSponsorship.id, id));
    } else {
      await db.insert(schema.partnerSponsorship).values(values);
    }
    if (before !== v.phase) await logPhase(v.companyId, v.project, before, v.phase);
    await syncCompany(v.companyId);
  });
}

/** Para o pipeline por projeto: mover um apoio de fase. */
export async function setSponsorshipPhase(id: string, phase: string) {
  return guarded(W, async () => {
    const next = z.enum(PHASES).parse(phase);
    const [cur] = await db.select().from(schema.partnerSponsorship).where(eq(schema.partnerSponsorship.id, idSchema.parse(id))).limit(1);
    if (!cur) throw fail("Apoio não encontrado.");
    if (cur.phase === next) return;
    await db.update(schema.partnerSponsorship).set({ phase: next, updatedAt: new Date() }).where(eq(schema.partnerSponsorship.id, cur.id));
    await logPhase(cur.companyId, cur.project, cur.phase, next);
    await syncCompany(cur.companyId);
  });
}

export async function deleteSponsorship(id: string) {
  return guarded(W, async () => {
    const [cur] = await db.select().from(schema.partnerSponsorship).where(eq(schema.partnerSponsorship.id, idSchema.parse(id))).limit(1);
    if (!cur) return;
    await db.delete(schema.partnerSponsorship).where(eq(schema.partnerSponsorship.id, cur.id));
    await syncCompany(cur.companyId);
  });
}

/* ----------------------------- Contactos ----------------------------- */

const contactInput = z.object({
  id: idSchema.optional(),
  companyId: idSchema,
  name: z.string().trim().min(1, "Indica o nome").max(160),
  role: text(160),
  email,
  phone: text(60),
  linkedin: website,
  notes: text(2000),
});
export type ContactInput = z.input<typeof contactInput>;

/** O contacto principal da empresa (campos da ficha) é o primeiro da lista. */
async function syncPrimaryContact(companyId: string, clearIfNone = true) {
  const [first] = await db.select().from(schema.partnerContact).where(eq(schema.partnerContact.companyId, companyId)).orderBy(asc(schema.partnerContact.position), asc(schema.partnerContact.createdAt)).limit(1);
  if (!first && !clearIfNone) return;
  await db
    .update(schema.partnerCompany)
    .set({ contactName: first?.name ?? null, contactEmail: first?.email ?? null, contactPhone: first?.phone ?? null, updatedAt: new Date() })
    .where(eq(schema.partnerCompany.id, companyId));
}

export async function saveContact(data: ContactInput) {
  return guarded(W, async () => {
    const { id, ...v } = contactInput.parse(data);
    if (id) await db.update(schema.partnerContact).set({ ...v, updatedAt: new Date() }).where(eq(schema.partnerContact.id, id));
    else {
      const last = await db.select({ p: schema.partnerContact.position }).from(schema.partnerContact).where(eq(schema.partnerContact.companyId, v.companyId));
      await db.insert(schema.partnerContact).values({ ...v, position: Math.max(-1, ...last.map((r) => r.p)) + 1 });
    }
    await syncPrimaryContact(v.companyId);
  });
}

export async function deleteContact(id: string) {
  return guarded(W, async () => {
    const [cur] = await db.select().from(schema.partnerContact).where(eq(schema.partnerContact.id, idSchema.parse(id))).limit(1);
    if (!cur) return;
    await db.delete(schema.partnerContact).where(eq(schema.partnerContact.id, cur.id));
    await syncPrimaryContact(cur.companyId);
  });
}

/* --------------------------- Contrapartidas --------------------------- */

const counterpartInput = z.object({
  id: idSchema.optional(),
  companyId: idSchema,
  description: z.string().trim().min(1, "Descreve a contrapartida").max(500),
  category: text(80),
  project: text(60),
  dueAt: dayStr,
  ownerName: text(120),
  deliveryNote: text(1000),
  note: text(1000),
});
export type CounterpartInput = z.input<typeof counterpartInput>;

export async function saveCounterpart(data: CounterpartInput) {
  return guarded(W, async () => {
    const { id, ...rest } = counterpartInput.parse(data);
    const [stored] = id ? await db.select({ n: schema.partnerCounterpart.ownerName }).from(schema.partnerCounterpart).where(eq(schema.partnerCounterpart.id, id)).limit(1) : [];
    const v = { ...rest, ownerName: await teamName(rest.ownerName, stored?.n) };
    if (id) await db.update(schema.partnerCounterpart).set({ ...v, updatedAt: new Date() }).where(eq(schema.partnerCounterpart.id, id));
    else await db.insert(schema.partnerCounterpart).values(v);
  });
}

export async function setCounterpartDone(id: string, done: boolean) {
  return guarded(W, async () => {
    await db
      .update(schema.partnerCounterpart)
      .set({ doneAt: done ? new Date() : null, updatedAt: new Date() })
      .where(eq(schema.partnerCounterpart.id, idSchema.parse(id)));
  });
}

export async function deleteCounterpart(id: string) {
  return guarded(W, async () => {
    await db.delete(schema.partnerCounterpart).where(eq(schema.partnerCounterpart.id, idSchema.parse(id)));
  });
}
