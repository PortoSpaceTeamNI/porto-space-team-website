"use server";

import { z } from "zod";
import {
  createCategory as createCategoryOp, createItem as createItemOp, createLocation as createLocationOp, deleteCategory as deleteCategoryOp,
  deleteItem as deleteItemOp, deleteLocation as deleteLocationOp, setItemPhoto as setItemPhotoOp, updateCategory as updateCategoryOp,
  updateItem as updateItemOp, updateLocation as updateLocationOp,
} from "@/lib/inventory/ops-catalog";
import { changes } from "@/lib/inventory/history-labels";
import { describe, ownerName, placeName } from "@/lib/inventory/history";
import { listCategories } from "@/lib/inventory/queries";
import { getCategoryRow, getItemRow, getLocationRow } from "@/lib/inventory/repo";
import { pathLabel } from "@/lib/inventory/tree";
import { KIND_LABELS } from "../_components/labels";
import { inventoryAction } from "../_lib/guard";
import { id, kind, owner, text } from "../_lib/schemas";

const itemSchema = z.object({
  name: z.string().trim().min(1, "O nome é obrigatório.").max(300),
  kind,
  categoryId: id.nullable().optional(),
  description: text.optional(),
  manufacturer: z.string().max(200).optional(),
  mpn: z.string().max(200).optional(),
  package: z.string().max(100).optional(),
  supplierUrl: z.string().max(1000).optional(),
  datasheetUrl: z.string().max(1000).optional(),
  unit: z.string().max(20).optional(),
  minStock: z.number().min(0).nullable().optional(),
  hazardClass: z.string().max(100).optional(),
  storageNotes: text.optional(),
  labelText: z.string().max(100).optional(),
  photoUrl: z.string().max(1000).optional(),
  owner: owner.optional(),
  version: id.optional(),
});
export type ItemFormInput = z.input<typeof itemSchema>;

/* artigos: criar = inventory:edit; editar = dono/admin; apagar = admin */
export async function createItem(input: ItemFormInput) {
  return inventoryAction("inventory:edit", async ({ actor, log }) => {
    const item = await createItemOp(actor, itemSchema.parse(input));
    log({ action: "item.create", entity: "item", entityId: item.id, label: await describe.item(item.id), details: KIND_LABELS[item.kind] });
    return { itemId: item.id };
  });
}
export async function updateItem(input: ItemFormInput & { itemId: number }) {
  return inventoryAction("inventory:edit", async ({ actor, log }) => {
    const { itemId, ...rest } = itemSchema.extend({ itemId: id }).parse(input);
    const b = await getItemRow(itemId);
    const a = await updateItemOp(actor, itemId, rest);
    const [cats, ownerB, ownerA, label] = await Promise.all([listCategories(), ownerName(b), ownerName(a), describe.item(itemId)]);
    log({
      action: "item.update", entity: "item", entityId: itemId, label,
      details: changes({
        Nome: [b.name, a.name], Tipo: [KIND_LABELS[b.kind], KIND_LABELS[a.kind]], Categoria: [pathLabel(cats, b.categoryId), pathLabel(cats, a.categoryId)],
        Descrição: [b.description, a.description], Fabricante: [b.manufacturer, a.manufacturer], Referência: [b.mpn, a.mpn], Formato: [b.package, a.package],
        Unidade: [b.unit, a.unit], "Stock mínimo": [b.minStock, a.minStock], Dono: [ownerB, ownerA], Fornecedor: [b.supplierUrl, a.supplierUrl],
        Datasheet: [b.datasheetUrl, a.datasheetUrl], "Classe de perigo": [b.hazardClass, a.hazardClass], Armazenamento: [b.storageNotes, a.storageNotes],
        "Texto da etiqueta": [b.labelText, a.labelText], Foto: [b.photoUrl && "antiga", a.photoUrl === b.photoUrl ? b.photoUrl && "antiga" : a.photoUrl && "nova"],
      }),
    });
    return { version: a.version };
  });
}
export async function setItemPhoto(input: { itemId: number; photoUrl: string }) {
  return inventoryAction("inventory:edit", async ({ actor, log }) => {
    const v = z.object({ itemId: id, photoUrl: z.string().max(1000) }).parse(input);
    await setItemPhotoOp(actor, v.itemId, v.photoUrl);
    log({ action: "item.photo", entity: "item", entityId: v.itemId, label: await describe.item(v.itemId) });
  });
}
export async function deleteItem(input: { itemId: number }) {
  return inventoryAction("inventory:admin", async ({ actor, log }) => {
    const { itemId } = z.object({ itemId: id }).parse(input);
    const label = await describe.item(itemId);
    await deleteItemOp(actor, itemId);
    log({ action: "item.delete", label, details: "com o stock, unidades e reservas" });
  });
}

/* sítios: criar = inventory:edit; editar/apagar = inventory:admin */
const locationSchema = z.object({ parentId: id.nullable().optional(), name: z.string().trim().min(1, "O nome é obrigatório.").max(200), description: text.optional(), version: id.optional() });
export async function createLocation(input: z.input<typeof locationSchema>) {
  return inventoryAction("inventory:edit", async ({ actor, log }) => {
    const l = await createLocationOp(actor, locationSchema.parse(input));
    log({ action: "location.create", entity: "location", entityId: l.id, label: describe.location(await placeName(l.id), l.id) });
    return { locationId: l.id };
  });
}
export async function updateLocation(input: z.input<typeof locationSchema> & { locationId: number }) {
  return inventoryAction("inventory:admin", async ({ actor, log }) => {
    const { locationId, ...rest } = locationSchema.extend({ locationId: id }).parse(input);
    const [b, from] = await Promise.all([getLocationRow(locationId), placeName(locationId)]);
    const a = await updateLocationOp(actor, locationId, rest);
    log({ action: "location.update", entity: "location", entityId: locationId, label: describe.location(from, locationId), details: changes({ Caminho: [from, await placeName(locationId)], Descrição: [b.description, a.description] }) });
    return { version: a.version };
  });
}
export async function deleteLocation(input: { locationId: number }) {
  return inventoryAction("inventory:admin", async ({ actor, log }) => {
    const { locationId } = z.object({ locationId: id }).parse(input);
    const label = describe.location(await placeName(locationId), locationId);
    await deleteLocationOp(actor, locationId);
    log({ action: "location.delete", label });
  });
}

/* categorias */
const categorySchema = z.object({ parentId: id.nullable().optional(), name: z.string().trim().min(1, "O nome é obrigatório.").max(200), version: id.optional() });
export async function createCategory(input: z.input<typeof categorySchema>) {
  return inventoryAction("inventory:edit", async ({ actor, log }) => {
    const c = await createCategoryOp(actor, categorySchema.parse(input));
    log({ action: "category.create", label: c.name });
    return { categoryId: c.id };
  });
}
export async function updateCategory(input: z.input<typeof categorySchema> & { categoryId: number }) {
  return inventoryAction("inventory:admin", async ({ actor, log }) => {
    const { categoryId, ...rest } = categorySchema.extend({ categoryId: id }).parse(input);
    const before = pathLabel(await listCategories(), categoryId);
    const c = await updateCategoryOp(actor, categoryId, rest);
    log({ action: "category.update", label: before || c.name, details: changes({ Caminho: [before, pathLabel(await listCategories(), categoryId)] }) });
    return { version: c.version };
  });
}
export async function deleteCategory(input: { categoryId: number }) {
  return inventoryAction("inventory:admin", async ({ actor, log }) => {
    const { categoryId } = z.object({ categoryId: id }).parse(input);
    const { name } = await getCategoryRow(categoryId);
    await deleteCategoryOp(actor, categoryId);
    log({ action: "category.delete", label: name });
  });
}
