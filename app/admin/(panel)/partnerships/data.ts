import "server-only";
import { and, asc, count, desc, eq, isNull, max, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CommRow, CompanyRow, NeedRow, TaskRow, UserOpt } from "./constants";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export async function getUsers(): Promise<UserOpt[]> {
  return db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email })
    .from(schema.user)
    .where(eq(schema.user.approvalStatus, "APPROVED"))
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
  let last = new Map<string, Date | null>();
  let open = new Map<string, number>();
  if (opts.withStats) {
    const [l, o] = await Promise.all([
      db
        .select({ id: schema.partnerCommunication.companyId, at: max(schema.partnerCommunication.occurredAt) })
        .from(schema.partnerCommunication)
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
    nextStep: r.nextStep,
    nextStepAt: iso(r.nextStepAt),
    valueCents: r.valueCents,
    season: r.season,
    notes: r.notes,
    archivedAt: iso(r.archivedAt),
    lastCommAt: iso(last.get(r.id) ?? null),
    openTasks: open.get(r.id) ?? 0,
  }));
}

export async function getCommunications(opts: { companyId?: string; limit?: number } = {}): Promise<CommRow[]> {
  const t = schema.partnerCommunication;
  const rows = await db
    .select()
    .from(t)
    .where(opts.companyId ? eq(t.companyId, opts.companyId) : undefined)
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
  return rows.map((r) => ({ id: r.id, companyId: r.companyId, title: r.title, dueAt: iso(r.dueAt), assigneeId: r.assigneeId, doneAt: iso(r.doneAt) }));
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
  }));
}
