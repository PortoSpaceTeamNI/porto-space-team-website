import "server-only";
import { and, asc, count, desc, eq, isNull, max, notInArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { INVENTORY_ONLY_ROLES } from "@/lib/authz";
import { orderPeople } from "./people";
import type { CommRow, CompanyRow, ContactRow, CounterpartRow, NeedRow, PartnerConfig, SponsorshipRow, TaskRow, TemplateRow, UserOpt } from "./constants";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export async function getUsers(): Promise<UserOpt[]> {
  return db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email })
    .from(schema.user)
    // contas só-inventário (e convidados) não entram no Dashboard, não podem ser responsáveis
    .where(and(eq(schema.user.approvalStatus, "APPROVED"), notInArray(schema.user.role, INVENTORY_ONLY_ROLES)))
    .orderBy(asc(schema.user.name))
    .limit(500);
}

export async function getCompanies(opts: { archived?: boolean; withStats?: boolean } = {}): Promise<CompanyRow[]> {
  const c = schema.partnerCompany;
  const rows = await db
    .select()
    .from(c)
    .where(opts.archived ? undefined : isNull(c.archivedAt))
    .orderBy(asc(c.name))
    .limit(2000);
  const sp = schema.partnerSponsorship;
  const supports = new Map<string, { project: string; phase: string; ownerName: string | null }[]>();
  for (const { companyId, ...x } of await db.select({ companyId: sp.companyId, project: sp.project, phase: sp.phase, ownerName: sp.ownerName }).from(sp))
    supports.set(companyId, [...(supports.get(companyId) ?? []), x]);
  let last = new Map<string, Date | null>();
  let open = new Map<string, number>();
  if (opts.withStats) {
    const [l, o] = await Promise.all([
      db
        .select({ id: schema.partnerCommunication.companyId, at: max(schema.partnerCommunication.occurredAt) })
        .from(schema.partnerCommunication)
        .where(eq(schema.partnerCommunication.kind, "comm"))
        .groupBy(schema.partnerCommunication.companyId),
      db
        .select({ id: schema.partnerTask.companyId, n: count() })
        .from(schema.partnerTask)
        .where(isNull(schema.partnerTask.doneAt))
        .groupBy(schema.partnerTask.companyId),
    ]);
    last = new Map(l.map((x) => [x.id, x.at]));
    open = new Map(o.filter((x) => x.id).map((x) => [x.id as string, x.n]));
  }
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    sector: r.sector,
    website: r.website,
    contactName: r.contactName,
    contactEmail: r.contactEmail,
    contactPhone: r.contactPhone,
    stage: r.stage,
    ownerId: r.ownerId,
    ownerName: r.ownerName,
    nextStep: r.nextStep,
    nextStepAt: iso(r.nextStepAt),
    valueCents: r.valueCents,
    season: r.season,
    notes: r.notes,
    archivedAt: iso(r.archivedAt),
    tags: r.tags,
    origin: r.origin,
    city: r.city,
    about: r.about,
    lastContactAt: iso(r.lastContactAt),
    supports: supports.get(r.id) ?? [],
    lastCommAt: iso(last.get(r.id) ?? null),
    openTasks: open.get(r.id) ?? 0,
  }));
}

/** kind: "comm" (omissão) = só comunicações; "phase" = só mudanças de fase; "all" = tudo. */
export async function getCommunications(opts: { companyId?: string; limit?: number; kind?: "comm" | "phase" | "all" } = {}): Promise<CommRow[]> {
  const t = schema.partnerCommunication;
  const rows = await db
    .select()
    .from(t)
    .where(and(opts.companyId ? eq(t.companyId, opts.companyId) : undefined, (opts.kind ?? "comm") === "all" ? undefined : eq(t.kind, opts.kind ?? "comm")))
    .orderBy(desc(t.occurredAt))
    .limit(opts.limit ?? 1000);
  return rows.map((r) => ({
    id: r.id,
    companyId: r.companyId,
    channel: r.channel,
    direction: r.direction,
    summary: r.summary,
    onBehalfOf: r.onBehalfOf,
    occurredAt: r.occurredAt.toISOString(),
    authorId: r.authorId,
    authorName: r.authorName,
    kind: r.kind,
  }));
}

export async function getTasks(opts: { companyId?: string; assigneeId?: string; openOnly?: boolean; limit?: number } = {}): Promise<TaskRow[]> {
  const t = schema.partnerTask;
  const rows = await db
    .select()
    .from(t)
    .where(
      and(
        opts.companyId ? eq(t.companyId, opts.companyId) : undefined,
        opts.assigneeId ? eq(t.assigneeId, opts.assigneeId) : undefined,
        opts.openOnly ? isNull(t.doneAt) : undefined,
      ),
    )
    .orderBy(sql`${t.dueAt} asc nulls last`, desc(t.createdAt))
    .limit(opts.limit ?? 1000);
  return rows.map((r) => ({
    id: r.id,
    companyId: r.companyId,
    title: r.title,
    dueAt: iso(r.dueAt),
    assigneeId: r.assigneeId,
    assigneeName: r.assigneeName,
    status: r.status,
    priority: r.priority,
    notes: r.notes,
    number: r.number,
    createdByName: r.createdByName,
    createdAt: r.createdAt.toISOString(),
    doneAt: iso(r.doneAt),
  }));
}

export async function getNeeds(opts: { companyId?: string } = {}): Promise<NeedRow[]> {
  const t = schema.partnerNeed;
  const rows = await db
    .select()
    .from(t)
    .where(opts.companyId ? eq(t.companyId, opts.companyId) : undefined)
    .orderBy(desc(t.createdAt))
    .limit(1000);
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    area: r.area,
    priority: r.priority,
    status: r.status,
    companyId: r.companyId,
    project: r.project,
    supportKind: r.supportKind,
    quantity: r.quantity,
    estimatedCents: r.estimatedCents,
    dueAt: iso(r.dueAt),
    requestedBy: r.requestedBy,
    notes: r.notes,
    number: r.number,
    createdByName: r.createdByName,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getContacts(companyId: string): Promise<ContactRow[]> {
  const t = schema.partnerContact;
  const rows = await db.select().from(t).where(eq(t.companyId, companyId)).orderBy(asc(t.position));
  return rows.map((r) => ({ id: r.id, companyId: r.companyId, name: r.name, role: r.role, email: r.email, phone: r.phone, linkedin: r.linkedin, notes: r.notes }));
}

export async function getSponsorships(companyId: string): Promise<SponsorshipRow[]> {
  const t = schema.partnerSponsorship;
  const rows = await db.select().from(t).where(eq(t.companyId, companyId)).orderBy(asc(t.project), asc(t.createdAt));
  return rows.map((r) => ({
    id: r.id,
    companyId: r.companyId,
    project: r.project,
    phase: r.phase,
    tier: r.tier,
    departments: r.departments,
    supportKinds: r.supportKinds,
    offering: r.offering,
    askedCents: r.askedCents,
    cashCents: r.cashCents,
    inKindCents: r.inKindCents,
    ownerName: r.ownerName,
    nextStep: r.nextStep,
    nextStepAt: iso(r.nextStepAt),
    notes: r.notes,
    declinedReason: r.declinedReason,
    toConfirm: r.toConfirm,
  }));
}

export async function getCounterparts(companyId: string): Promise<CounterpartRow[]> {
  const t = schema.partnerCounterpart;
  const rows = await db.select().from(t).where(eq(t.companyId, companyId)).orderBy(asc(t.createdAt));
  return rows.map((r) => ({ id: r.id, companyId: r.companyId, description: r.description, category: r.category, project: r.project, dueAt: iso(r.dueAt), ownerName: r.ownerName, note: r.note, deliveryNote: r.deliveryNote, doneAt: iso(r.doneAt) }));
}

export async function getTemplates(): Promise<TemplateRow[]> {
  const t = schema.partnerEmailTemplate;
  const rows = await db.select().from(t).orderBy(asc(t.position), asc(t.name));
  return rows.map((r) => ({ id: r.id, name: r.name, locale: r.locale, category: r.category, subject: r.subject, body: r.body }));
}

/** Projetos, departamentos, patamares e equipa da área de parcerias (guardados em site_setting). */
export async function getPartnerConfig(): Promise<PartnerConfig> {
  const [[row], members] = await Promise.all([
    db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "partner_config")).limit(1),
    db
      .select({ name: schema.teamMember.name, role: schema.teamMember.role, dept: schema.department.slug, year: schema.teamMember.year })
      .from(schema.teamMember)
      .leftJoin(schema.department, eq(schema.department.id, schema.teamMember.departmentId)),
  ]);
  const v = (row?.value ?? {}) as Partial<{ season: string; email: string; about: string; projects: { id: string; nome: string }[]; departments: string[]; tiers: { id: string; nome: string; beneficios?: string[] }[] }>;
  return {
    season: v.season ?? null,
    email: v.email ?? null,
    about: v.about ?? null,
    projects: v.projects ?? [],
    departments: v.departments ?? [],
    tiers: (v.tiers ?? []).map((t) => ({ id: t.id, nome: t.nome, beneficios: t.beneficios ?? [] })),
    people: orderPeople(members.map((m) => ({ ...m, role: m.role.pt }))),
  };
}

export type ProjectCard = { id: string; companyId: string; companyName: string; phase: string; tier: string | null; ownerName: string | null; nextStep: string | null; nextStepAt: string | null; guaranteedCents: number };

/** Apoios de um projeto (para o pipeline por projeto), sem as empresas arquivadas. */
export async function getProjectCards(project: string): Promise<ProjectCard[]> {
  const t = schema.partnerSponsorship;
  const c = schema.partnerCompany;
  const rows = await db
    .select({ s: t, name: c.name })
    .from(t)
    .innerJoin(c, eq(c.id, t.companyId))
    .where(and(eq(t.project, project), isNull(c.archivedAt)))
    .orderBy(asc(c.name));
  return rows.map(({ s, name }) => ({
    id: s.id,
    companyId: s.companyId,
    companyName: name,
    phase: s.phase,
    tier: s.tier,
    ownerName: s.ownerName,
    nextStep: s.nextStep,
    nextStepAt: iso(s.nextStepAt),
    guaranteedCents: (s.cashCents ?? 0) + (s.inKindCents ?? 0),
  }));
}
