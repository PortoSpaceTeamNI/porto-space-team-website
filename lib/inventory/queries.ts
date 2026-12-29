import "server-only";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { InvAsset, InvCategory, InvItem, InvLocation, InvMovement, InvReservation, InvRoomMap, InvStock } from "@/db/schema";
import { codePath, formatCode, parseCode, type CodeKind } from "./codes";
import { peopleMask } from "./access";
import { loadRefs, type Refs } from "./context";
import { exportCsv, type ExportRow } from "./export";
import { canEdit, canRelease, type Actor } from "./ownership";
import { activeReservation, byStart, liveReservation } from "./repo";
import { makeDoc, parseQuery, queryIsEmpty, rank, searchItems, type SearchableItem } from "./search";
import { ancestors, pathLabel, subtreeIds, type TreeNode } from "./tree";
import { isActive, todayLisbon } from "./rules";

/**
 * Leituras para a UI (fase 2). Todas devolvem objetos simples e serializáveis
 * (datas como Date; os componentes cliente recebem-nas via props do servidor).
 */

/* --------------------------- meta e perfil --------------------------- */

export async function getMeta(): Promise<Refs> {
  return loadRefs();
}

export async function getMyDepartmentIds(userId: string): Promise<string[]> {
  const r = await db.select({ id: schema.invUserDepartment.departmentId }).from(schema.invUserDepartment).where(eq(schema.invUserDepartment.userId, userId));
  return r.map((x) => x.id);
}

/** Pessoas (para filtros e "quem tem o quê"). Só nome/id — sem emails. */
export async function listPeople() {
  return db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(eq(schema.user.approvalStatus, "APPROVED")).orderBy(asc(schema.user.name));
}

/* ------------------------- sítios e categorias ------------------------- */

export const listLocations = (): Promise<InvLocation[]> => db.select().from(schema.invLocation).orderBy(asc(schema.invLocation.name));
export const listCategories = (): Promise<InvCategory[]> => db.select().from(schema.invCategory).orderBy(asc(schema.invCategory.name));

/** Lotes e unidades diretamente em cada sítio (para a árvore). */
export async function listLocationCounts(): Promise<{ locationId: number; stockLots: number; assets: number }[]> {
  const [s, a] = await Promise.all([
    db.select({ id: schema.invStock.locationId, n: sql<number>`count(*)::int` }).from(schema.invStock).groupBy(schema.invStock.locationId),
    db.select({ id: schema.invAsset.locationId, n: sql<number>`count(*)::int` }).from(schema.invAsset).where(sql`${schema.invAsset.locationId} IS NOT NULL`).groupBy(schema.invAsset.locationId),
  ]);
  const m = new Map<number, { locationId: number; stockLots: number; assets: number }>();
  for (const x of s) m.set(x.id, { locationId: x.id, stockLots: x.n, assets: 0 });
  for (const x of a) {
    const cur = m.get(x.id!) ?? { locationId: x.id!, stockLots: 0, assets: 0 };
    cur.assets = x.n;
    m.set(x.id!, cur);
  }
  return [...m.values()];
}

export type StockRow = InvStock & { itemName: string; itemUnit: string; locationPath: string; reserved: number; free: number };
export type AssetRow = InvAsset & { itemName: string; locationPath: string | null; loan: { userId: string | null; userName: string | null; dueAt: Date | null } | null };

export async function getLocationDetail(id: number) {
  const all = await listLocations();
  const loc = all.find((l) => l.id === id);
  if (!loc) return null;
  const [stock, assets] = await Promise.all([stockRows(eq(schema.invStock.locationId, id), all), assetRows(eq(schema.invAsset.locationId, id), all)]);
  return {
    location: loc,
    path: ancestors(all as TreeNode[], id) as InvLocation[],
    children: all.filter((l) => l.parentId === id),
    stock,
    assets,
  };
}

/** Tudo o que está num sítio e nos sítios dentro dele (para planta/pesquisa por sítio). */
export async function getLocationSubtreeContents(id: number) {
  const all = await listLocations();
  const ids = subtreeIds(all, id);
  const [stock, assets] = await Promise.all([
    stockRows(inArray(schema.invStock.locationId, ids), all),
    assetRows(inArray(schema.invAsset.locationId, ids), all),
  ]);
  return { stock, assets };
}

/* ------------------------------- stock ------------------------------- */

async function reservedByStock(stockIds: number[]): Promise<Map<number, number>> {
  if (stockIds.length === 0) return new Map();
  const r = await db
    .select({ id: schema.invReservation.stockId, n: sql<number>`sum(${schema.invReservation.quantity})::float8` })
    .from(schema.invReservation)
    .where(and(inArray(schema.invReservation.stockId, stockIds), activeReservation()))
    .groupBy(schema.invReservation.stockId);
  return new Map(r.map((x) => [x.id!, Number(x.n)]));
}

async function stockRows(where: ReturnType<typeof eq> | ReturnType<typeof inArray>, locs: InvLocation[]): Promise<StockRow[]> {
  const r = await db
    .select({ s: schema.invStock, itemName: schema.invItem.name, itemUnit: schema.invItem.unit })
    .from(schema.invStock)
    .innerJoin(schema.invItem, eq(schema.invItem.id, schema.invStock.itemId))
    .where(where)
    .orderBy(asc(schema.invItem.name), asc(schema.invStock.id));
  const reserved = await reservedByStock(r.map((x) => x.s.id));
  return r.map((x) => {
    const res = reserved.get(x.s.id) ?? 0;
    return { ...x.s, itemName: x.itemName, itemUnit: x.itemUnit, locationPath: pathLabel(locs, x.s.locationId), reserved: res, free: Math.max(Math.round((x.s.quantity - res) * 1000) / 1000, 0) };
  });
}

async function assetRows(where: ReturnType<typeof eq> | ReturnType<typeof inArray>, locs: InvLocation[]): Promise<AssetRow[]> {
  const r = await db
    .select({ a: schema.invAsset, itemName: schema.invItem.name })
    .from(schema.invAsset)
    .innerJoin(schema.invItem, eq(schema.invItem.id, schema.invAsset.itemId))
    .where(where)
    .orderBy(asc(schema.invItem.name), asc(schema.invAsset.id));
  const open = r.length
    ? await db
        .select({ assetId: schema.invLoan.assetId, userId: schema.invLoan.userId, userName: schema.user.name, dueAt: schema.invLoan.dueAt })
        .from(schema.invLoan)
        .leftJoin(schema.user, eq(schema.user.id, schema.invLoan.userId))
        .where(and(inArray(schema.invLoan.assetId, r.map((x) => x.a.id)), isNull(schema.invLoan.returnedAt)))
    : [];
  const mask = await peopleMask();
  const loans = new Map(open.map((l) => [l.assetId, mask(l)]));
  return r.map((x) => {
    const l = loans.get(x.a.id);
    return {
      ...x.a,
      itemName: x.itemName,
      locationPath: x.a.locationId != null ? pathLabel(locs, x.a.locationId) : null,
      loan: l ? { userId: l.userId, userName: l.userName, dueAt: l.dueAt } : null,
    };
  });
}

export type ReservationRow = InvReservation & {
  userName: string | null;
  label: string;
  canRelease: boolean;
  /** Ainda não começou. */
  upcoming: boolean;
  /** Só na página com todas as reservas. */
  item?: { name: string; code: string; href: string; where: string | null };
};

type Mask = Awaited<ReturnType<typeof peopleMask>>;
const reservationRow = (r: InvReservation, userName: string | null, actor: Actor | null, refs: Refs, mask: Mask): ReservationRow => ({
  ...mask({ ...r, userName }),
  label: r.departmentId ? (refs.departments.find((d) => d.id === r.departmentId)?.name ?? "?") : r.projectId ? (refs.projects.find((p) => p.id === r.projectId)?.code ?? "?") : "a equipa",
  canRelease: !!actor && canRelease(actor, r),
  upcoming: !isActive(r),
});

/** Reservas por cumprir (a decorrer e marcadas para mais tarde). */
async function liveReservationRows(where: ReturnType<typeof eq>, actor: Actor | null, refs: Refs): Promise<ReservationRow[]> {
  const r = await db
    .select({ r: schema.invReservation, userName: schema.user.name })
    .from(schema.invReservation)
    .leftJoin(schema.user, eq(schema.user.id, schema.invReservation.userId))
    .where(and(where, liveReservation()))
    .orderBy(byStart);
  const mask = await peopleMask();
  return r.map((x) => reservationRow(x.r, x.userName, actor, refs, mask));
}

/** Todas as reservas por cumprir, com o artigo e o sítio. */
export async function listReservations(actor: Actor): Promise<ReservationRow[]> {
  const [mask, refs, locs, r] = await Promise.all([
    peopleMask(),
    loadRefs(),
    listLocations(),
    db
      .select({ r: schema.invReservation, userName: schema.user.name, itemName: schema.invItem.name, stockLoc: schema.invStock.locationId, assetLoc: schema.invAsset.locationId })
      .from(schema.invReservation)
      .innerJoin(schema.invItem, eq(schema.invItem.id, schema.invReservation.itemId))
      .leftJoin(schema.invStock, eq(schema.invStock.id, schema.invReservation.stockId))
      .leftJoin(schema.invAsset, eq(schema.invAsset.id, schema.invReservation.assetId))
      .leftJoin(schema.user, eq(schema.user.id, schema.invReservation.userId))
      .where(liveReservation())
      .orderBy(byStart),
  ]);
  return r.map((x) => {
    const loc = x.stockLoc ?? x.assetLoc;
    const [kind, id] = x.r.assetId != null ? (["A", x.r.assetId] as const) : (["S", x.r.stockId!] as const);
    return { ...reservationRow(x.r, x.userName, actor, refs, mask), item: { name: x.itemName, code: formatCode(kind, id), href: codePath(kind, id), where: loc != null ? pathLabel(locs, loc) : null } };
  });
}

export type MovementRow = InvMovement & { userName: string | null; itemName: string };

export async function listMovements(f: { itemId?: number; assetId?: number; stockId?: number; userId?: string; limit?: number } = {}): Promise<MovementRow[]> {
  const conds = [
    f.itemId != null ? eq(schema.invMovement.itemId, f.itemId) : undefined,
    f.assetId != null ? eq(schema.invMovement.assetId, f.assetId) : undefined,
    f.stockId != null ? eq(schema.invMovement.stockId, f.stockId) : undefined,
    f.userId != null ? eq(schema.invMovement.userId, f.userId) : undefined,
  ].filter(Boolean) as ReturnType<typeof eq>[];
  const r = await db
    .select({ m: schema.invMovement, userName: schema.user.name, itemName: schema.invItem.name })
    .from(schema.invMovement)
    .leftJoin(schema.user, eq(schema.user.id, schema.invMovement.userId))
    .innerJoin(schema.invItem, eq(schema.invItem.id, schema.invMovement.itemId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(schema.invMovement.at), desc(schema.invMovement.id))
    .limit(Math.min(f.limit ?? 100, 1000));
  const mask = await peopleMask();
  return r.map((x) => ({ ...mask({ ...x.m, userName: x.userName }), itemName: x.itemName }));
}

export async function getStockDetail(actor: Actor | null, id: number) {
  const [locs, refs] = await Promise.all([listLocations(), loadRefs()]);
  const [stock] = await stockRows(eq(schema.invStock.id, id), locs);
  if (!stock) return null;
  const [item] = await db.select().from(schema.invItem).where(eq(schema.invItem.id, stock.itemId));
  const [movements, reservations] = await Promise.all([
    listMovements({ stockId: id, limit: 30 }),
    liveReservationRows(eq(schema.invReservation.stockId, id), actor, refs),
  ]);
  return { stock, item, location: locs.find((l) => l.id === stock.locationId) ?? null, movements, reservations, canEdit: !!actor && canEdit(actor, { projectId: stock.ownerProjectId, departmentId: stock.ownerDepartmentId }) };
}

export async function getAssetDetail(actor: Actor | null, id: number) {
  const [locs, refs] = await Promise.all([listLocations(), loadRefs()]);
  const [asset] = await assetRows(eq(schema.invAsset.id, id), locs);
  if (!asset) return null;
  const [item] = await db.select().from(schema.invItem).where(eq(schema.invItem.id, asset.itemId));
  const [mask, movements, reservations, loans] = await Promise.all([
    peopleMask(),
    listMovements({ assetId: id, limit: 30 }),
    liveReservationRows(eq(schema.invReservation.assetId, id), actor, refs),
    db
      .select({ l: schema.invLoan, userName: schema.user.name })
      .from(schema.invLoan)
      .leftJoin(schema.user, eq(schema.user.id, schema.invLoan.userId))
      .where(eq(schema.invLoan.assetId, id))
      .orderBy(desc(schema.invLoan.takenAt))
      .limit(30),
  ]);
  return { asset, item, movements, reservations, loans: loans.map((x) => mask({ ...x.l, userName: x.userName })), canEdit: !!actor && canEdit(actor, { projectId: asset.ownerProjectId, departmentId: asset.ownerDepartmentId }) };
}

/** Empréstimos abertos ("quem tem o quê"). */
export async function listOpenLoans(opts: { userId?: string } = {}) {
  const now = new Date();
  const r = await db
    .select({ l: schema.invLoan, userName: schema.user.name, itemName: schema.invItem.name, itemId: schema.invItem.id, assetId: schema.invAsset.id })
    .from(schema.invLoan)
    .innerJoin(schema.invAsset, eq(schema.invAsset.id, schema.invLoan.assetId))
    .innerJoin(schema.invItem, eq(schema.invItem.id, schema.invAsset.itemId))
    .leftJoin(schema.user, eq(schema.user.id, schema.invLoan.userId))
    .where(and(isNull(schema.invLoan.returnedAt), opts.userId ? eq(schema.invLoan.userId, opts.userId) : undefined))
    .orderBy(asc(schema.invLoan.takenAt));
  const mask = await peopleMask();
  return r.map((x) => ({ ...mask({ ...x.l, userName: x.userName }), itemName: x.itemName, itemId: x.itemId, overdue: !!x.l.dueAt && x.l.dueAt < now }));
}

/* ------------------------------- artigos ------------------------------- */

export type ItemSummary = InvItem & {
  categoryPath: string;
  totalQuantity: number;
  uncountedLots: number;
  approxLots: number;
  assetCount: number;
  availableCount: number;
  reservedQuantity: number;
  reservedAssets: number;
  lowStock: boolean;
};

async function summarize(items: InvItem[], cats: InvCategory[]): Promise<ItemSummary[]> {
  const ids = items.map((i) => i.id);
  if (ids.length === 0) return [];
  const [stock, assets, res] = await Promise.all([
    db
      .select({
        id: schema.invStock.itemId,
        total: sql<number>`COALESCE(sum(${schema.invStock.quantity}) FILTER (WHERE ${schema.invStock.countState} <> 'uncounted'), 0)::float8`,
        uncounted: sql<number>`count(*) FILTER (WHERE ${schema.invStock.countState} = 'uncounted')::int`,
        approx: sql<number>`count(*) FILTER (WHERE ${schema.invStock.countState} = 'approx')::int`,
      })
      .from(schema.invStock)
      .where(inArray(schema.invStock.itemId, ids))
      .groupBy(schema.invStock.itemId),
    db
      .select({
        id: schema.invAsset.itemId,
        n: sql<number>`count(*) FILTER (WHERE ${schema.invAsset.status} <> 'retired')::int`,
        avail: sql<number>`count(*) FILTER (WHERE ${schema.invAsset.status} = 'available')::int`,
      })
      .from(schema.invAsset)
      .where(inArray(schema.invAsset.itemId, ids))
      .groupBy(schema.invAsset.itemId),
    db
      .select({
        id: schema.invReservation.itemId,
        qty: sql<number>`COALESCE(sum(${schema.invReservation.quantity}) FILTER (WHERE ${schema.invReservation.stockId} IS NOT NULL), 0)::float8`,
        assets: sql<number>`count(*) FILTER (WHERE ${schema.invReservation.assetId} IS NOT NULL)::int`,
      })
      .from(schema.invReservation)
      .where(and(inArray(schema.invReservation.itemId, ids), activeReservation()))
      .groupBy(schema.invReservation.itemId),
  ]);
  const s = new Map(stock.map((x) => [x.id, x]));
  const a = new Map(assets.map((x) => [x.id, x]));
  const r = new Map(res.map((x) => [x.id, x]));
  return items.map((it) => {
    const total = Number(s.get(it.id)?.total ?? 0);
    return {
      ...it,
      categoryPath: pathLabel(cats, it.categoryId, " / "),
      totalQuantity: total,
      uncountedLots: s.get(it.id)?.uncounted ?? 0,
      approxLots: s.get(it.id)?.approx ?? 0,
      assetCount: a.get(it.id)?.n ?? 0,
      availableCount: a.get(it.id)?.avail ?? 0,
      reservedQuantity: Number(r.get(it.id)?.qty ?? 0),
      reservedAssets: r.get(it.id)?.assets ?? 0,
      lowStock: it.minStock != null && (s.get(it.id)?.uncounted ?? 0) === 0 && total < it.minStock,
    };
  });
}

/** Lista/pesquisa de artigos com totais. `q` pesquisa pt/en sem acentos (ver search.ts). */
export async function listItems(f: { q?: string; kind?: InvItem["kind"]; categoryId?: number; limit?: number } = {}): Promise<ItemSummary[]> {
  const cats = await listCategories();
  const catIds = f.categoryId != null ? subtreeIds(cats, f.categoryId) : null;
  const items = await db
    .select()
    .from(schema.invItem)
    .where(and(f.kind ? eq(schema.invItem.kind, f.kind) : undefined, catIds ? inArray(schema.invItem.categoryId, catIds) : undefined))
    .orderBy(asc(schema.invItem.name));
  const limit = f.limit ?? 50;
  const withPath = items.map((it) => ({ ...it, categoryPath: pathLabel(cats, it.categoryId, " ") }));
  const hits = f.q?.trim() ? searchItems<InvItem & SearchableItem>(withPath, f.q, limit) : withPath.slice(0, limit);
  return summarize(hits as InvItem[], cats);
}

/** Artigos abaixo do stock mínimo. */
export async function listLowStock(): Promise<ItemSummary[]> {
  const cats = await listCategories();
  const items = await db.select().from(schema.invItem).where(sql`${schema.invItem.minStock} IS NOT NULL`).orderBy(asc(schema.invItem.name));
  return (await summarize(items, cats)).filter((i) => i.lowStock);
}

export async function getItemDetail(actor: Actor | null, id: number) {
  const [item] = await db.select().from(schema.invItem).where(eq(schema.invItem.id, id));
  if (!item) return null;
  const [locs, cats, refs] = await Promise.all([listLocations(), listCategories(), loadRefs()]);
  const [summary] = await summarize([item], cats);
  const [stock, assets, movements, reservations] = await Promise.all([
    stockRows(eq(schema.invStock.itemId, id), locs),
    assetRows(eq(schema.invAsset.itemId, id), locs),
    listMovements({ itemId: id, limit: 30 }),
    liveReservationRows(eq(schema.invReservation.itemId, id), actor, refs),
  ]);
  return { item: summary, stock, assets, movements, reservations, canEdit: !!actor && canEdit(actor, { projectId: item.ownerProjectId, departmentId: item.ownerDepartmentId }) };
}

/* ------------------------- pesquisa e códigos ------------------------- */

/** Para onde aponta um código (L12/I5/S40/A7, ou o URL do QR), se existir. */
export async function resolveCode(input: string): Promise<{ code: string; kind: CodeKind; id: number; path: string } | null> {
  const c = parseCode(input);
  if (!c) return null;
  const t = { L: schema.invLocation, I: schema.invItem, S: schema.invStock, A: schema.invAsset }[c.kind];
  const [row] = await db.select({ id: t.id }).from(t).where(eq(t.id, c.id)).limit(1);
  return row ? { code: `${c.kind}${c.id}`, kind: c.kind, id: c.id, path: codePath(c.kind, c.id) } : null;
}

/** Pesquisa global: artigos (pt/en), sítios (pelo nome e caminho) e códigos. */
export async function searchAll(q: string) {
  const query = q.trim();
  if (!query) return { items: [] as ItemSummary[], locations: [] as (InvLocation & { path: string })[], code: null };
  const [items, locs, code] = await Promise.all([listItems({ q: query, limit: 30 }), listLocations(), resolveCode(query)]);
  const parsed = parseQuery(query);
  let locations: (InvLocation & { path: string })[] = [];
  if (!queryIsEmpty(parsed)) {
    // um sítio casa com o próprio nome e, com menos peso, com os nomes dos pais ("caixa 1 gaveta 5")
    const docs = locs.map((l) => makeDoc([{ text: l.name, weight: 3 }, { text: pathLabel(locs, l.id, " "), weight: 1 }, { text: l.description, weight: 0.5 }]));
    locations = rank(parsed, docs).slice(0, 20).map((i) => ({ ...locs[i], path: pathLabel(locs, locs[i].id) }));
  }
  return { items, locations, code };
}

/* ------------------------------ plantas ------------------------------ */

export const listMaps = (): Promise<InvRoomMap[]> => db.select().from(schema.invRoomMap).orderBy(asc(schema.invRoomMap.name));
export async function getMap(id: number): Promise<InvRoomMap | null> {
  const [m] = await db.select().from(schema.invRoomMap).where(eq(schema.invRoomMap.id, id));
  return m ?? null;
}

/* ------------------------ etiquetas e exportação ------------------------ */

export const listPrintJobs = (limit = 100) => db.select().from(schema.invPrintJob).orderBy(desc(schema.invPrintJob.id)).limit(limit);

/** Todo o inventário (lotes e unidades) como CSV reimportável. */
export async function exportInventoryCsv(): Promise<string> {
  const [locs, cats, refs, items, stock, assets] = await Promise.all([
    listLocations(),
    listCategories(),
    loadRefs(),
    db.select().from(schema.invItem).orderBy(asc(schema.invItem.name)),
    db.select().from(schema.invStock).orderBy(asc(schema.invStock.id)),
    db.select().from(schema.invAsset).orderBy(asc(schema.invAsset.id)),
  ]);
  const today = todayLisbon();
  const res = await db.select().from(schema.invReservation).where(and(isNull(schema.invReservation.releasedAt)));
  // o CSV não leva datas: só saem as que estão a decorrer
  const live = res.filter((r) => isActive(r, today));
  const byItem = new Map(items.map((i) => [i.id, i]));
  const ownerStr = (o: { ownerProjectId: number | null; ownerDepartmentId: string | null }) => {
    if (o.ownerDepartmentId) {
      const d = refs.departments.find((x) => x.id === o.ownerDepartmentId);
      return d?.slug ?? "";
    }
    return o.ownerProjectId ? (refs.projects.find((p) => p.id === o.ownerProjectId)?.code ?? "") : "";
  };
  const forStr = (r: InvReservation) => (r.departmentId ? (refs.departments.find((d) => d.id === r.departmentId)?.slug ?? "") : r.projectId ? (refs.projects.find((p) => p.id === r.projectId)?.code ?? "") : "");
  const out: ExportRow[] = [];
  const base = (it: InvItem) => ({ name: it.name, kind: it.kind, category: pathLabel(cats, it.categoryId, "/"), manufacturer: it.manufacturer, mpn: it.mpn, package: it.package, description: it.description, unit: it.unit });
  for (const s of stock) {
    const it = byItem.get(s.itemId)!;
    const r = live.filter((x) => x.stockId === s.id);
    const rq = r.reduce((a, x) => a + x.quantity, 0);
    out.push({
      ...base(it), quantity: s.countState === "uncounted" ? "+++" : s.countState === "approx" ? `~${s.quantity}` : s.quantity,
      location: pathLabel(locs, s.locationId, "/"), owner: ownerStr(s), serial: "", status: "", lot: s.lot, expiresOn: s.expiresOn ?? "",
      reserved: rq || "", reservedFor: r[0] ? forStr(r[0]) : "", reservedNote: r[0]?.note ?? "",
    });
  }
  for (const a of assets) {
    const it = byItem.get(a.itemId)!;
    const r = live.find((x) => x.assetId === a.id);
    out.push({
      ...base(it), quantity: 1, location: a.locationId != null ? pathLabel(locs, a.locationId, "/") : "", owner: ownerStr(a), serial: a.serial,
      status: a.status === "on_loan" ? "available" : a.status, lot: "", expiresOn: "", reserved: r ? 1 : "", reservedFor: r ? forStr(r) : "", reservedNote: r?.note ?? "",
    });
  }
  return exportCsv(out);
}
