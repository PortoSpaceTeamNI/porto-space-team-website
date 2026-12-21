import type { InvCountState, InvKind } from "@/db/schema";
import { parseCsv } from "./csv";
import { parseOwner } from "./departments";
import { InventoryError } from "./errors";
import { projectIdOfDepartment, validateOwner, type DepartmentRef, type Owner, type ProjectRef } from "./ownership";
import { parseQuantity, round } from "./quantity";

/**
 * Importação de CSV (porta de importer.go). Duas fases, ambas puras:
 *  1. `parseImport` lê e valida as linhas (nada é escrito se houver erros);
 *  2. `planImport` decide o que criar/atualizar dado o estado atual da base de
 *     dados, com ids pré-alocados — assim tudo se escreve num único `db.batch`
 *     (atómico: ou entra tudo ou nada).
 */

export const IMPORT_COLUMNS = [
  "name", "kind", "category", "manufacturer", "mpn", "package", "description", "unit", "min_stock",
  "supplier_url", "datasheet_url", "quantity", "location", "lot", "expires_on", "serial", "owner",
  "status", "reserved", "reserved_for", "reserved_note", "label",
] as const;
export type ImportColumn = (typeof IMPORT_COLUMNS)[number];

export const MAX_IMPORT_ROWS = 5000;

export type ImportRow = {
  line: number;
  name: string;
  kind: InvKind;
  quantity: number;
  countState: InvCountState;
  location: string;
  errors: string[];
  fields: Partial<Record<ImportColumn, string>>;
  expiresOn: string | null;
  minStock: number | null;
  owner: Owner;
  qtyNote: string;
  /** Reserva feita depois de entrar o stock/unidades. 0 = nenhuma. */
  reserveQty: number;
  reserveFor: Owner;
  reserveNote: string;
};

export type ImportRefs = { projects: readonly ProjectRef[]; departments: readonly DepartmentRef[] };

const isUnitKind = (k: string) => k === "tool" || k === "flight_hw";
const KINDS = ["consumable", "hazmat", "tool", "flight_hw"];

export function parseImport(text: string, refs: ImportRefs): ImportRow[] {
  let records: string[][];
  try {
    records = parseCsv(text);
  } catch (e) {
    throw new InventoryError(e instanceof Error ? e.message : "Não foi possível ler o CSV.");
  }
  const header = records.shift();
  if (!header) throw new InventoryError("Não foi possível ler o cabeçalho do CSV.");
  const col = new Map<string, number>();
  header.forEach((h, i) => col.set(h.replace(/^\uFEFF/, "").trim().toLowerCase(), i));
  if (!col.has("name")) {
    throw new InventoryError(`O CSV precisa de uma coluna "name"; colunas conhecidas: ${IMPORT_COLUMNS.join(", ")}.`);
  }
  const rows: ImportRow[] = [];
  records.forEach((rec, idx) => {
    if (rec.join("") === "") return;
    const fields: ImportRow["fields"] = {};
    for (const c of IMPORT_COLUMNS) {
      const i = col.get(c);
      if (i != null && i < rec.length) fields[c] = rec[i].trim();
    }
    rows.push(validateRow(idx + 2, fields, refs));
  });
  if (rows.length === 0) throw new InventoryError("O CSV não tem linhas.");
  if (rows.length > MAX_IMPORT_ROWS) throw new InventoryError(`No máximo ${MAX_IMPORT_ROWS} linhas por importação.`);
  return rows;
}

function validateRow(line: number, f: ImportRow["fields"], refs: ImportRefs): ImportRow {
  const errors: string[] = [];
  const bad = (m: string) => errors.push(m);
  const row: ImportRow = {
    line,
    name: f.name ?? "",
    kind: "consumable",
    quantity: 0,
    countState: "exact",
    location: f.location ?? "",
    errors,
    fields: f,
    expiresOn: null,
    minStock: null,
    owner: { projectId: null, departmentId: null },
    qtyNote: "",
    reserveQty: 0,
    reserveFor: { projectId: null, departmentId: null },
    reserveNote: "",
  };
  if (!row.name) bad("o nome está vazio");

  const kind = (f.kind ?? "").toLowerCase() || "consumable";
  if (KINDS.includes(kind)) row.kind = kind as InvKind;
  else bad(`tipo "${kind}": usa consumable, tool, hazmat ou flight_hw`);

  try {
    const q = parseQuantity(f.quantity ?? "");
    row.quantity = q.value;
    row.countState = q.state;
    row.qtyNote = q.note;
    if (q.unit && !f.unit) f.unit = q.unit;
  } catch (e) {
    bad(e instanceof Error ? e.message : String(e));
  }

  if (isUnitKind(row.kind)) {
    if (!f.quantity) row.quantity = 1;
    if (row.countState !== "exact" || !Number.isInteger(row.quantity) || row.quantity > 50) {
      bad("ferramentas e hardware contam-se uma a uma: a quantidade tem de ser um número inteiro até 50");
    }
  }
  if ((row.quantity > 0 || row.countState === "uncounted") && !row.location) bad("a quantidade precisa de um sítio");

  const st = (f.status ?? "").toLowerCase();
  if (st) {
    if (!isUnitKind(row.kind)) bad("o estado só se aplica a ferramentas e hardware");
    else if (["available", "broken", "in_repair", "retired"].includes(st)) f.status = st;
    else bad(`estado "${st}": usa available, broken, in_repair ou retired`);
  }

  if (f.expires_on) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(f.expires_on) && !Number.isNaN(Date.parse(f.expires_on))) row.expiresOn = f.expires_on;
    else bad(`expires_on "${f.expires_on}": usa AAAA-MM-DD`);
  }
  if (f.min_stock) {
    const v = Number(f.min_stock.replace(",", "."));
    if (Number.isFinite(v)) row.minStock = v;
    else bad(`min_stock "${f.min_stock}" não é um número`);
  }
  if (f.serial && row.quantity > 1) bad("um n.º de série só serve para uma ferramenta");

  if (f.owner) {
    try {
      row.owner = validateOwner(parseOwner(f.owner, refs.projects, refs.departments));
    } catch (e) {
      bad(e instanceof Error ? e.message : String(e));
    }
  }
  validateReservation(row, refs, bad);
  return row;
}

/** reserved ("all" ou número), reserved_for (formato do dono; por omissão o da linha), reserved_note (obrigatório). */
function validateReservation(row: ImportRow, refs: ImportRefs, bad: (m: string) => void) {
  const f = row.fields;
  const r = (f.reserved ?? "").toLowerCase();
  if (!r) {
    if (f.reserved_note || f.reserved_for) bad('reserved_for/reserved_note precisam de uma quantidade reservada (um número ou "all")');
    return;
  }
  row.reserveNote = f.reserved_note ?? "";
  if (!row.reserveNote) bad("uma reserva precisa de reserved_note (para quê)");
  if (r === "all") {
    if (row.countState === "uncounted") bad('"all" de um lote não contado não se pode reservar; indica um número');
    else row.reserveQty = row.quantity;
  } else {
    const v = Number(r.replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) bad(`reserved "${f.reserved}": usa um número ou "all"`);
    else {
      if (row.countState !== "uncounted" && v > row.quantity) bad(`reservado ${v} é mais do que a quantidade ${row.quantity}`);
      if (isUnitKind(row.kind) && !Number.isInteger(v)) bad("reserva unidades inteiras");
      row.reserveQty = v;
    }
  }
  row.reserveFor = row.owner;
  if (f.reserved_for) {
    try {
      row.reserveFor = parseOwner(f.reserved_for, refs.projects, refs.departments);
    } catch (e) {
      bad(`reserved_for: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Plano                                                               */
/* ------------------------------------------------------------------ */

export type ImportSnapshot = {
  categories: { id: number; parentId: number | null; name: string }[];
  locations: { id: number; parentId: number | null; name: string }[];
  items: { id: number; name: string; kind: string; package: string; mpn: string }[];
  stocks: {
    id: number;
    itemId: number;
    locationId: number;
    lot: string;
    expiresOn: string | null;
    ownerProjectId: number | null;
    ownerDepartmentId: string | null;
    quantity: number;
    countState: InvCountState;
  }[];
};

export type PlanTable = "category" | "location" | "item" | "stock" | "asset" | "reservation";
export type Alloc = (table: PlanTable) => number;

export type ImportPlan = {
  categories: { id: number; parentId: number | null; name: string }[];
  locations: { id: number; parentId: number | null; name: string }[];
  items: {
    id: number;
    name: string;
    kind: InvKind;
    categoryId: number | null;
    description: string;
    manufacturer: string;
    mpn: string;
    package: string;
    supplierUrl: string;
    datasheetUrl: string;
    unit: string;
    minStock: number | null;
    labelText: string;
    ownerProjectId: number | null;
    ownerDepartmentId: string | null;
  }[];
  /** Lotes novos (já com a soma de todas as linhas que entraram neles). */
  stocks: {
    id: number;
    itemId: number;
    locationId: number;
    quantity: number;
    countState: InvCountState;
    lot: string;
    expiresOn: string | null;
    ownerProjectId: number | null;
    ownerDepartmentId: string | null;
  }[];
  /** Lotes que já existiam e recebem quantidade. */
  stockUpdates: { id: number; quantity: number; countState: InvCountState }[];
  assets: {
    id: number;
    itemId: number;
    serial: string;
    locationId: number;
    status: "available" | "broken" | "in_repair" | "retired";
    notes: string;
    ownerProjectId: number | null;
    ownerDepartmentId: string | null;
  }[];
  reservations: {
    id: number;
    itemId: number;
    stockId: number | null;
    assetId: number | null;
    quantity: number;
    projectId: number | null;
    departmentId: string | null;
    note: string;
  }[];
  movements: {
    kind: "receive" | "asset_create" | "reserve";
    itemId: number;
    stockId: number | null;
    assetId: number | null;
    toLocationId: number | null;
    quantity: number;
    projectId: number | null;
    departmentId: string | null;
    note: string;
    reservationId: number | null;
  }[];
  createdItems: number;
};

const k = (parent: number | null, name: string) => `${parent ?? 0}/${name.toLowerCase()}`;

/**
 * Decide o que escrever. `tag` aparece nas notas dos movimentos ("importado: ficheiro.csv")
 * para se perceber a origem (e permitir scripts idempotentes).
 */
export function planImport(
  rows: readonly ImportRow[],
  snap: ImportSnapshot,
  alloc: Alloc,
  refs: ImportRefs,
  tag = "importado",
): ImportPlan {
  const plan: ImportPlan = {
    categories: [], locations: [], items: [], stocks: [], stockUpdates: [], assets: [],
    reservations: [], movements: [], createdItems: 0,
  };
  const cats = new Map(snap.categories.map((c) => [k(c.parentId, c.name), c.id]));
  const locs = new Map(snap.locations.map((l) => [k(l.parentId, l.name), l.id]));
  const items = new Map<string, number>();
  const itemByMpn = new Map<string, number>();
  const itemKey = (name: string, kind: string, pkg: string) => `${name.toLowerCase()}|${kind}|${pkg.toLowerCase()}`;
  for (const it of snap.items) {
    const key = itemKey(it.name, it.kind, it.package);
    if (!items.has(key)) items.set(key, it.id);
    if (it.mpn && !itemByMpn.has(it.mpn)) itemByMpn.set(it.mpn, it.id);
  }
  const lotKey = (s: { itemId: number; locationId: number; lot: string; expiresOn: string | null; ownerProjectId: number | null; ownerDepartmentId: string | null }) =>
    [s.itemId, s.locationId, s.lot, s.expiresOn ?? "", s.ownerProjectId ?? "", s.ownerDepartmentId ?? ""].join("|");
  type Lot = { id: number; quantity: number; countState: InvCountState; isNew: boolean };
  const lots = new Map<string, Lot>();
  for (const s of snap.stocks) lots.set(lotKey(s), { id: s.id, quantity: s.quantity, countState: s.countState, isNew: false });
  const touchedExisting = new Set<number>();

  const resolvePath = (path: string, known: Map<string, number>, out: { id: number; parentId: number | null; name: string }[]) => {
    let parent: number | null = null;
    for (const raw of path.split("/")) {
      const part = raw.trim();
      if (!part) continue;
      const key = k(parent, part);
      let id = known.get(key);
      if (id == null) {
        id = alloc(out === plan.categories ? "category" : "location");
        out.push({ id, parentId: parent, name: part });
        known.set(key, id);
      }
      parent = id;
    }
    return parent;
  };

  for (const row of rows) {
    const f = row.fields;
    const categoryId = f.category ? resolvePath(f.category, cats, plan.categories) : null;

    let itemId = (f.mpn && itemByMpn.get(f.mpn)) || items.get(itemKey(row.name, row.kind, f.package ?? ""));
    if (itemId == null) {
      itemId = alloc("item");
      plan.items.push({
        id: itemId, name: row.name, kind: row.kind, categoryId, description: f.description ?? "",
        manufacturer: f.manufacturer ?? "", mpn: f.mpn ?? "", package: f.package ?? "",
        supplierUrl: f.supplier_url ?? "", datasheetUrl: f.datasheet_url ?? "", unit: f.unit || "pcs",
        minStock: row.minStock, labelText: f.label ?? "",
        ownerProjectId: row.owner.projectId, ownerDepartmentId: row.owner.departmentId,
      });
      plan.createdItems++;
      items.set(itemKey(row.name, row.kind, f.package ?? ""), itemId);
      if (f.mpn) itemByMpn.set(f.mpn, itemId);
    }
    if (row.quantity === 0 && row.countState !== "uncounted") continue;

    const note = row.qtyNote ? `${tag} ${row.qtyNote}` : tag;
    const locationId = resolvePath(row.location, locs, plan.locations);
    if (locationId == null) throw new InventoryError(`Linha ${row.line}: o sítio "${row.location}" está vazio.`);
    const why = {
      projectId: row.reserveFor.projectId ?? projectOfDept(row.reserveFor.departmentId, refs),
      departmentId: row.reserveFor.departmentId,
    };

    if (isUnitKind(row.kind)) {
      for (let i = 0; i < row.quantity; i++) {
        const assetId = alloc("asset");
        plan.assets.push({
          id: assetId, itemId, serial: f.serial ?? "", locationId, status: (f.status as never) || "available",
          notes: note, ownerProjectId: row.owner.projectId, ownerDepartmentId: row.owner.departmentId,
        });
        plan.movements.push({
          kind: "asset_create", itemId, stockId: null, assetId, toLocationId: locationId, quantity: 1,
          projectId: null, departmentId: null, note: "", reservationId: null,
        });
        if (i < row.reserveQty) {
          const rid = alloc("reservation");
          plan.reservations.push({ id: rid, itemId, stockId: null, assetId, quantity: 1, ...why, note: row.reserveNote });
          plan.movements.push({
            kind: "reserve", itemId, stockId: null, assetId, toLocationId: null, quantity: 1, ...why,
            note: row.reserveNote, reservationId: rid,
          });
        }
      }
      continue;
    }

    const base = {
      itemId, locationId, lot: f.lot ?? "", expiresOn: row.expiresOn,
      ownerProjectId: row.owner.projectId, ownerDepartmentId: row.owner.departmentId,
    };
    const key = lotKey(base);
    const qty = row.countState === "uncounted" ? 0 : row.quantity;
    let lot = lots.get(key);
    if (lot) {
      const state: InvCountState =
        lot.countState === "uncounted" || row.countState === "uncounted" ? "uncounted"
        : lot.countState === "approx" || row.countState === "approx" ? "approx" : "exact";
      lot.countState = state;
      lot.quantity = state === "uncounted" ? 0 : round(lot.quantity + qty);
      if (!lot.isNew) touchedExisting.add(lot.id);
    } else {
      lot = { id: alloc("stock"), quantity: qty, countState: row.countState, isNew: true };
      lots.set(key, lot);
      plan.stocks.push({ ...base, id: lot.id, quantity: qty, countState: row.countState });
    }
    plan.movements.push({
      kind: "receive", itemId, stockId: lot.id, assetId: null, toLocationId: locationId, quantity: qty,
      projectId: null, departmentId: null, note, reservationId: null,
    });
    if (row.reserveQty > 0) {
      const rid = alloc("reservation");
      plan.reservations.push({ id: rid, itemId, stockId: lot.id, assetId: null, quantity: row.reserveQty, ...why, note: row.reserveNote });
      plan.movements.push({
        kind: "reserve", itemId, stockId: lot.id, assetId: null, toLocationId: null, quantity: row.reserveQty, ...why,
        note: row.reserveNote, reservationId: rid,
      });
    }
  }

  // quantidades finais dos lotes novos (somadas ao longo das linhas) e dos antigos tocados
  for (const s of plan.stocks) {
    const lot = lots.get(lotKey(s))!;
    s.quantity = lot.quantity;
    s.countState = lot.countState;
  }
  for (const lot of lots.values()) {
    if (!lot.isNew && touchedExisting.has(lot.id)) plan.stockUpdates.push({ id: lot.id, quantity: lot.quantity, countState: lot.countState });
  }
  return plan;
}

function projectOfDept(departmentId: string | null, refs: ImportRefs): number | null {
  if (!departmentId) return null;
  const d = refs.departments.find((x) => x.id === departmentId);
  return d ? projectIdOfDepartment(d, refs.projects) : null;
}
