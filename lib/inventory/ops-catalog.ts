import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { InvCategory, InvItem, InvKind, InvLocation } from "@/db/schema";
import { ChangedError, ForbiddenOwnerError, InventoryError } from "./errors";
import { formatCode } from "./codes";
import { validateOwner, type Actor, type Owner } from "./ownership";
import { getCategoryRow, getItemRow, getLocationRow } from "./repo";
import { assertCanEdit } from "./ops-stock";
import { p, rows } from "./sql";
import { wouldCycle } from "./tree";

/**
 * Artigos, sítios e categorias.
 * Criar: qualquer pessoa com inventory:write. Editar artigos: donos/admin.
 * Editar/apagar sítios e categorias, apagar artigos: inventory:admin.
 */

export const KINDS: InvKind[] = ["consumable", "tool", "hazmat", "flight_hw"];

function requireAdmin(actor: Actor, what: string) {
  if (!actor.isAdmin) throw new ForbiddenOwnerError(`Só os admins do inventário podem ${what}.`);
}

/* ------------------------------ artigos ------------------------------ */

export type ItemInput = {
  name: string;
  kind: InvKind;
  categoryId?: number | null;
  description?: string;
  manufacturer?: string;
  mpn?: string;
  package?: string;
  supplierUrl?: string;
  datasheetUrl?: string;
  unit?: string;
  minStock?: number | null;
  hazardClass?: string;
  storageNotes?: string;
  labelText?: string;
  photoUrl?: string;
  owner?: Owner;
  version?: number;
};

function cleanItem(input: ItemInput) {
  const name = input.name.trim();
  if (!name) throw new InventoryError("O nome é obrigatório.");
  if (!KINDS.includes(input.kind)) throw new InventoryError("O tipo tem de ser consumable, tool, hazmat ou flight_hw.");
  for (const u of [input.supplierUrl, input.datasheetUrl, input.photoUrl]) {
    if (u && !/^https?:\/\//i.test(u)) throw new InventoryError("As ligações têm de começar por http:// ou https://.");
  }
  if (input.minStock != null && (!Number.isFinite(input.minStock) || input.minStock < 0)) {
    throw new InventoryError("O stock mínimo não pode ser negativo.");
  }
  return {
    name,
    kind: input.kind,
    categoryId: input.categoryId ?? null,
    description: input.description?.trim() ?? "",
    manufacturer: input.manufacturer?.trim() ?? "",
    mpn: input.mpn?.trim() ?? "",
    package: input.package?.trim() ?? "",
    supplierUrl: input.supplierUrl?.trim() ?? "",
    datasheetUrl: input.datasheetUrl?.trim() ?? "",
    unit: input.unit?.trim() || "pcs",
    minStock: input.minStock ?? null,
    hazardClass: input.hazardClass?.trim() ?? "",
    storageNotes: input.storageNotes?.trim() ?? "",
    labelText: input.labelText?.trim() ?? "",
    photoUrl: input.photoUrl?.trim() ?? "",
  };
}

/** Cria um artigo; recusa duplicados (mesmo nome+tipo+embalagem). */
export async function createItem(actor: Actor, input: ItemInput): Promise<InvItem> {
  const v = cleanItem(input);
  const owner = validateOwner(input.owner ?? { projectId: null, departmentId: null });
  if (v.categoryId != null) await getCategoryRow(v.categoryId);
  const out = await rows<{ id: number }>(sql`
    INSERT INTO inv_item (name, kind, category_id, description, manufacturer, mpn, package, supplier_url, datasheet_url, unit,
                          min_stock, hazard_class, storage_notes, label_text, photo_url, owner_project_id, owner_department_id)
    SELECT ${p.text(v.name)}, ${p.text(v.kind)}::inv_kind, ${p.int(v.categoryId)}, ${p.text(v.description)}, ${p.text(v.manufacturer)},
           ${p.text(v.mpn)}, ${p.text(v.package)}, ${p.text(v.supplierUrl)}, ${p.text(v.datasheetUrl)}, ${p.text(v.unit)},
           ${p.num(v.minStock)}, ${p.text(v.hazardClass)}, ${p.text(v.storageNotes)}, ${p.text(v.labelText)}, ${p.text(v.photoUrl)},
           ${p.int(owner.projectId)}, ${p.uuid(owner.departmentId)}
    WHERE NOT EXISTS (SELECT 1 FROM inv_item d WHERE lower(d.name) = lower(${p.text(v.name)}) AND d.kind = ${p.text(v.kind)}::inv_kind
                      AND lower(d.package) = lower(${p.text(v.package)}))
    RETURNING id`);
  if (out.length === 0) {
    const [dup] = await db
      .select({ id: schema.invItem.id, name: schema.invItem.name })
      .from(schema.invItem)
      .where(and(sql`lower(${schema.invItem.name}) = lower(${v.name})`, eq(schema.invItem.kind, v.kind), sql`lower(${schema.invItem.package}) = lower(${v.package})`))
      .limit(1);
    throw new InventoryError(`${dup?.name ?? v.name} já existe como ${formatCode("I", dup?.id ?? 0)}; acrescenta-lhe stock.`);
  }
  return getItemRow(out[0].id);
}

export async function updateItem(actor: Actor, itemId: number, input: ItemInput): Promise<InvItem> {
  const cur = await getItemRow(itemId);
  assertCanEdit(actor, cur);
  const v = cleanItem(input);
  const owner = validateOwner(input.owner ?? { projectId: cur.ownerProjectId, departmentId: cur.ownerDepartmentId });
  if (v.categoryId != null) await getCategoryRow(v.categoryId);
  const where = [eq(schema.invItem.id, itemId)];
  if (input.version != null) where.push(eq(schema.invItem.version, input.version));
  // dar o artigo a outros é permitido; depois já não o podes editar
  const [row] = await db
    .update(schema.invItem)
    .set({ ...v, ownerProjectId: owner.projectId, ownerDepartmentId: owner.departmentId, version: sql`${schema.invItem.version} + 1` })
    .where(and(...where))
    .returning();
  if (!row) throw new ChangedError();
  return row;
}

/** Só a fotografia (URL já guardado, ex.: Vercel Blob). Donos/admin. */
export async function setItemPhoto(actor: Actor, itemId: number, photoUrl: string): Promise<void> {
  const cur = await getItemRow(itemId);
  assertCanEdit(actor, cur);
  if (photoUrl && !/^https?:\/\//i.test(photoUrl)) throw new InventoryError("A fotografia tem de ser um URL http(s).");
  await db.update(schema.invItem).set({ photoUrl }).where(eq(schema.invItem.id, itemId));
}

export async function deleteItem(actor: Actor, itemId: number): Promise<void> {
  requireAdmin(actor, "apagar artigos");
  await getItemRow(itemId);
  await db.delete(schema.invItem).where(eq(schema.invItem.id, itemId));
}

/* ------------------------------ sítios ------------------------------ */

export type LocationInput = { parentId?: number | null; name: string; description?: string; version?: number };

async function assertUniqueName(table: "inv_location" | "inv_category", parentId: number | null, name: string, excludeId: number) {
  const t = sql.raw(table);
  const dup = await rows<{ id: number }>(sql`
    SELECT id FROM ${t} WHERE parent_id IS NOT DISTINCT FROM ${p.int(parentId)} AND lower(name) = lower(${p.text(name)}) AND id <> ${p.int(excludeId)} LIMIT 1`);
  if (dup.length) throw new InventoryError(`Já existe "${name}" aí.`);
}

export async function createLocation(actor: Actor, input: LocationInput): Promise<InvLocation> {
  const name = input.name.trim();
  if (!name) throw new InventoryError("O nome é obrigatório.");
  if (input.parentId != null) await getLocationRow(input.parentId);
  const out = await rows<{ id: number }>(sql`
    INSERT INTO inv_location (parent_id, name, description)
    SELECT ${p.int(input.parentId)}, ${p.text(name)}, ${p.text(input.description?.trim() ?? "")}
    WHERE NOT EXISTS (SELECT 1 FROM inv_location d WHERE d.parent_id IS NOT DISTINCT FROM ${p.int(input.parentId)} AND lower(d.name) = lower(${p.text(name)}))
    RETURNING id`);
  if (out.length === 0) throw new InventoryError(`Já existe um sítio chamado "${name}" aí.`);
  return getLocationRow(out[0].id);
}

export async function updateLocation(actor: Actor, id: number, input: LocationInput): Promise<InvLocation> {
  requireAdmin(actor, "editar sítios");
  const name = input.name.trim();
  if (!name) throw new InventoryError("O nome é obrigatório.");
  await getLocationRow(id);
  const parentId = input.parentId ?? null;
  if (parentId != null) {
    await getLocationRow(parentId);
    const all = await db.select({ id: schema.invLocation.id, parentId: schema.invLocation.parentId, name: schema.invLocation.name }).from(schema.invLocation);
    if (wouldCycle(all, id, parentId)) throw new InventoryError("Um sítio não pode ficar dentro de si próprio.");
  }
  await assertUniqueName("inv_location", parentId, name, id);
  const where = [eq(schema.invLocation.id, id)];
  if (input.version != null) where.push(eq(schema.invLocation.version, input.version));
  const [row] = await db
    .update(schema.invLocation)
    .set({ parentId, name, description: input.description?.trim() ?? "", version: sql`${schema.invLocation.version} + 1` })
    .where(and(...where))
    .returning();
  if (!row) throw new ChangedError();
  return row;
}

export async function deleteLocation(actor: Actor, id: number): Promise<void> {
  requireAdmin(actor, "apagar sítios");
  await getLocationRow(id);
  const [u] = await rows<{ n: number }>(sql`
    SELECT ((SELECT count(*) FROM inv_location WHERE parent_id = ${p.int(id)})
          + (SELECT count(*) FROM inv_stock WHERE location_id = ${p.int(id)})
          + (SELECT count(*) FROM inv_asset WHERE location_id = ${p.int(id)}))::int AS n`);
  if (u.n > 0) throw new InventoryError("Esvazia-o primeiro: ainda tem sítios, stock ou unidades.");
  await db.delete(schema.invLocation).where(eq(schema.invLocation.id, id));
}

/* ---------------------------- categorias ---------------------------- */

export type CategoryInput = { parentId?: number | null; name: string; version?: number };

export async function createCategory(actor: Actor, input: CategoryInput): Promise<InvCategory> {
  const name = input.name.trim();
  if (!name) throw new InventoryError("O nome é obrigatório.");
  if (input.parentId != null) await getCategoryRow(input.parentId);
  const out = await rows<{ id: number }>(sql`
    INSERT INTO inv_category (parent_id, name)
    SELECT ${p.int(input.parentId)}, ${p.text(name)}
    WHERE NOT EXISTS (SELECT 1 FROM inv_category d WHERE d.parent_id IS NOT DISTINCT FROM ${p.int(input.parentId)} AND lower(d.name) = lower(${p.text(name)}))
    RETURNING id`);
  if (out.length === 0) throw new InventoryError(`Já existe uma categoria "${name}" aí.`);
  return getCategoryRow(out[0].id);
}

export async function updateCategory(actor: Actor, id: number, input: CategoryInput): Promise<InvCategory> {
  requireAdmin(actor, "editar categorias");
  const name = input.name.trim();
  if (!name) throw new InventoryError("O nome é obrigatório.");
  await getCategoryRow(id);
  const parentId = input.parentId ?? null;
  if (parentId != null) {
    await getCategoryRow(parentId);
    const all = await db.select({ id: schema.invCategory.id, parentId: schema.invCategory.parentId, name: schema.invCategory.name }).from(schema.invCategory);
    if (wouldCycle(all, id, parentId)) throw new InventoryError("Uma categoria não pode ficar dentro de si própria.");
  }
  await assertUniqueName("inv_category", parentId, name, id);
  const where = [eq(schema.invCategory.id, id)];
  if (input.version != null) where.push(eq(schema.invCategory.version, input.version));
  const [row] = await db.update(schema.invCategory).set({ parentId, name, version: sql`${schema.invCategory.version} + 1` }).where(and(...where)).returning();
  if (!row) throw new ChangedError();
  return row;
}

export async function deleteCategory(actor: Actor, id: number): Promise<void> {
  requireAdmin(actor, "apagar categorias");
  await getCategoryRow(id);
  const [u] = await rows<{ n: number }>(sql`
    SELECT ((SELECT count(*) FROM inv_category WHERE parent_id = ${p.int(id)}) + (SELECT count(*) FROM inv_item WHERE category_id = ${p.int(id)}))::int AS n`);
  if (u.n > 0) throw new InventoryError("Ainda tem subcategorias ou artigos.");
  await db.delete(schema.invCategory).where(eq(schema.invCategory.id, id));
}
