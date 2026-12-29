import "server-only";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Role } from "@/db/schema";
import { loadRefs } from "./context";
import { formatCode, type CodeKind } from "./codes";
import { GUEST_DOMAIN } from "./guest";
import type { HistoryAccount, HistoryAction, HistoryEntity } from "./history-labels";
import { purposeLabel } from "./ownership";
import { getAssetRow, getStockRow } from "./repo";
import { pathLabel } from "./tree";

/**
 * Histórico do inventário (tabela inv_log), visível só para Admin e Superadmin em /inventory/history.
 * Cada action diz o que fez com `ctx.log(...)` (app/inventory/_lib/guard.ts) e a linha grava-se depois de correr bem.
 * `inv_movement` continua a ser o registo de quantidades de cada artigo e apaga-se com ele; este não.
 */
export type HistoryEntry = { action: HistoryAction; entity?: HistoryEntity; entityId?: number | null; label?: string; details?: string };
export type HistoryPerson = { id: string; name: string; email: string; role: Role };

export function accountKind(p: Pick<HistoryPerson, "email" | "role">): HistoryAccount {
  if (p.role === "google") return "google";
  if (p.email.endsWith(`@${GUEST_DOMAIN}`)) return "guest";
  return p.role === "inventory" ? "inventory" : "site";
}

export async function recordHistory(person: HistoryPerson, entries: HistoryEntry[]): Promise<void> {
  if (entries.length === 0) return;
  const rows = entries.map((e) => ({
    userId: person.id,
    userName: person.name,
    userEmail: person.email,
    account: accountKind(person),
    action: e.action,
    entity: e.entity ?? "",
    entityId: e.entityId ?? null,
    label: (e.label ?? "").slice(0, 300),
    details: (e.details ?? "").slice(0, 1000),
  }));
  try {
    // a ação já foi feita: se falhar (ligação, ou conta apagada entretanto), tenta outra vez sem a ligação à conta
    await db.insert(schema.invLog).values(rows).catch(() => db.insert(schema.invLog).values(rows.map((r) => ({ ...r, userId: null }))));
  } catch (e) {
    console.error("[inventory history] não gravado", entries.map((x) => x.action), e);
  }
}

/* ------------------------------ nomes para o registo ------------------------------ */

const named = (name: string | undefined, kind: CodeKind, id: number) => (name ? `${name} (${formatCode(kind, id)})` : formatCode(kind, id));

async function itemRow(id: number) {
  const [r] = await db.select({ name: schema.invItem.name, unit: schema.invItem.unit }).from(schema.invItem).where(eq(schema.invItem.id, id)).limit(1);
  return r;
}

export async function placeName(id: number | null | undefined): Promise<string> {
  if (id == null) return "sem sítio";
  const all = await db.select({ id: schema.invLocation.id, parentId: schema.invLocation.parentId, name: schema.invLocation.name }).from(schema.invLocation);
  return pathLabel(all, id) || formatCode("L", id);
}

/** Como se chama cada coisa, lido antes de a mudar (depois de apagada já não dá). */
export const describe = {
  item: async (id: number) => named((await itemRow(id))?.name, "I", id),
  stock: async (id: number) => {
    const s = await getStockRow(id);
    const [item, place] = await Promise.all([itemRow(s.itemId), placeName(s.locationId)]);
    return { label: named(item?.name, "S", id), unit: item?.unit ?? "", place, row: s };
  },
  asset: async (id: number) => {
    const a = await getAssetRow(id);
    return { label: named([(await itemRow(a.itemId))?.name, a.serial].filter(Boolean).join(" · "), "A", id), row: a };
  },
  location: (name: string, id: number) => named(name, "L", id),
};

export async function forWhom(p: { projectId?: number | null; departmentId?: string | null }): Promise<string> {
  if (p.projectId == null && !p.departmentId) return "";
  const refs = await loadRefs();
  return `para ${purposeLabel({ projectId: p.projectId ?? null, departmentId: p.departmentId ?? null }, refs.projects, refs.departments)}`;
}

export async function ownerName(o: { ownerProjectId: number | null; ownerDepartmentId: string | null }): Promise<string> {
  const refs = await loadRefs();
  return purposeLabel({ projectId: o.ownerProjectId, departmentId: o.ownerDepartmentId }, refs.projects, refs.departments);
}

export const joinDetails = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");

/* ------------------------------ leitura ------------------------------ */

export const HISTORY_PAGE = 50;

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function listHistory(f: { q?: string; account?: string; group?: string; page?: number }) {
  const page = Math.max(1, f.page ?? 1);
  const t = schema.invLog;
  const q = f.q?.trim().slice(0, 100);
  const rows = await db
    .select()
    .from(t)
    .where(
      and(
        q ? or(ilike(t.userName, like(q)), ilike(t.userEmail, like(q)), ilike(t.label, like(q)), ilike(t.details, like(q))) : undefined,
        f.account ? eq(t.account, f.account) : undefined,
        f.group ? sql`split_part(${t.action}, '.', 1) = ${f.group}` : undefined,
      ),
    )
    .orderBy(desc(t.at), desc(t.id))
    .limit(HISTORY_PAGE + 1)
    .offset((page - 1) * HISTORY_PAGE);
  return { rows: rows.slice(0, HISTORY_PAGE), hasMore: rows.length > HISTORY_PAGE, page };
}
