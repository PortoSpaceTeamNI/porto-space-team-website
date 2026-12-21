import "server-only";
import { like, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { loadRefs } from "./context";
import { ForbiddenOwnerError } from "./errors";
import { parseImport, planImport, type Alloc, type ImportPlan, type ImportRow, type PlanTable } from "./import-plan";
import type { Actor } from "./ownership";
import { rows } from "./sql";

/**
 * Importação de CSV: só inventory:admin. Valida tudo primeiro (não escreve nada se
 * houver erros) e depois escreve num único `db.batch` (atómico). Os ids são
 * pré-alocados das sequências para as linhas se poderem referir umas às outras.
 */

export type ImportReport = {
  rows: Pick<ImportRow, "line" | "name" | "kind" | "quantity" | "countState" | "location" | "errors">[];
  valid: boolean;
  committed: boolean;
  counts?: {
    items: number;
    categories: number;
    locations: number;
    stocks: number;
    stockUpdates: number;
    assets: number;
    reservations: number;
    movements: number;
  };
};

const SEQUENCES: Record<PlanTable, string> = {
  category: "inv_category",
  location: "inv_location",
  item: "inv_item",
  stock: "inv_stock",
  asset: "inv_asset",
  reservation: "inv_reservation",
};

async function allocate(need: Record<PlanTable, number>): Promise<Record<PlanTable, number[]>> {
  const out = {} as Record<PlanTable, number[]>;
  await Promise.all(
    (Object.keys(SEQUENCES) as PlanTable[]).map(async (t) => {
      out[t] =
        need[t] === 0
          ? []
          : (
              await rows<{ id: number }>(
                sql`SELECT nextval(pg_get_serial_sequence(${SEQUENCES[t]}, 'id'))::int AS id FROM generate_series(1, ${need[t]}::int)`,
              )
            ).map((r) => r.id);
    }),
  );
  return out;
}

async function snapshot() {
  const [categories, locations, items, stocks] = await Promise.all([
    db.select({ id: schema.invCategory.id, parentId: schema.invCategory.parentId, name: schema.invCategory.name }).from(schema.invCategory),
    db.select({ id: schema.invLocation.id, parentId: schema.invLocation.parentId, name: schema.invLocation.name }).from(schema.invLocation),
    db
      .select({ id: schema.invItem.id, name: schema.invItem.name, kind: schema.invItem.kind, package: schema.invItem.package, mpn: schema.invItem.mpn })
      .from(schema.invItem),
    db
      .select({
        id: schema.invStock.id, itemId: schema.invStock.itemId, locationId: schema.invStock.locationId, lot: schema.invStock.lot,
        expiresOn: schema.invStock.expiresOn, ownerProjectId: schema.invStock.ownerProjectId,
        ownerDepartmentId: schema.invStock.ownerDepartmentId, quantity: schema.invStock.quantity, countState: schema.invStock.countState,
      })
      .from(schema.invStock),
  ]);
  return { categories, locations, items, stocks };
}

const chunk = <T>(a: T[], n = 400): T[][] => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/** Já há movimentos importados com esta etiqueta? (para scripts idempotentes) */
export async function importAlreadyDone(tag: string): Promise<boolean> {
  const [r] = await db.select({ id: schema.invMovement.id }).from(schema.invMovement).where(like(schema.invMovement.note, `${tag}%`)).limit(1);
  return !!r;
}

export async function importCsv(actor: Actor, text: string, opts: { commit: boolean; tag?: string }): Promise<ImportReport> {
  if (!actor.isAdmin) throw new ForbiddenOwnerError("Só os admins do inventário podem importar.");
  const refs = await loadRefs();
  const parsed = parseImport(text, refs);
  const valid = parsed.every((r) => r.errors.length === 0);
  const report: ImportReport = {
    rows: parsed.map((r) => ({ line: r.line, name: r.name, kind: r.kind, quantity: r.quantity, countState: r.countState, location: r.location, errors: r.errors })),
    valid,
    committed: false,
  };
  if (!opts.commit || !valid) return report;

  const snap = await snapshot();
  const tag = opts.tag ?? "importado";
  // 1.ª passagem: só conta os ids de que precisa; 2.ª: planeia com ids reais
  const need: Record<PlanTable, number> = { category: 0, location: 0, item: 0, stock: 0, asset: 0, reservation: 0 };
  planImport(parsed, snap, (t) => ++need[t], refs, tag);
  const ids = await allocate(need);
  const alloc: Alloc = (t) => {
    const id = ids[t].shift();
    if (id == null) throw new Error(`ids insuficientes para ${t}`);
    return id;
  };
  const plan = planImport(parsed, snap, alloc, refs, tag);
  await writePlan(actor, plan);
  report.committed = true;
  report.counts = {
    items: plan.createdItems,
    categories: plan.categories.length,
    locations: plan.locations.length,
    stocks: plan.stocks.length,
    stockUpdates: plan.stockUpdates.length,
    assets: plan.assets.length,
    reservations: plan.reservations.length,
    movements: plan.movements.length,
  };
  return report;
}

async function writePlan(actor: Actor, plan: ImportPlan) {
  type Stmt = Parameters<typeof db.batch>[0][number];
  const stmts: Stmt[] = [];
  for (const c of chunk(plan.categories)) stmts.push(db.insert(schema.invCategory).values(c));
  for (const c of chunk(plan.locations)) stmts.push(db.insert(schema.invLocation).values(c));
  for (const c of chunk(plan.items)) stmts.push(db.insert(schema.invItem).values(c));
  for (const c of chunk(plan.stocks)) stmts.push(db.insert(schema.invStock).values(c));
  for (const u of plan.stockUpdates) {
    stmts.push(db.update(schema.invStock).set({ quantity: u.quantity, countState: u.countState, updatedAt: new Date() }).where(sql`${schema.invStock.id} = ${u.id}`));
  }
  for (const c of chunk(plan.assets)) stmts.push(db.insert(schema.invAsset).values(c));
  for (const c of chunk(plan.reservations)) stmts.push(db.insert(schema.invReservation).values(c.map((r) => ({ ...r, userId: actor.userId }))));
  for (const c of chunk(plan.movements)) stmts.push(db.insert(schema.invMovement).values(c.map((m) => ({ ...m, userId: actor.userId }))));
  if (stmts.length) await db.batch(stmts as [Stmt, ...Stmt[]]);
}
