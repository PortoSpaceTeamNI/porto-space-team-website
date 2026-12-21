"use server";

import { z } from "zod";
import {
  createCategory as createCategoryOp, createItem as createItemOp, createLocation as createLocationOp, deleteCategory as deleteCategoryOp,
  deleteItem as deleteItemOp, deleteLocation as deleteLocationOp, setItemPhoto as setItemPhotoOp, updateCategory as updateCategoryOp,
  updateItem as updateItemOp, updateLocation as updateLocationOp,
} from "@/lib/inventory/ops-catalog";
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

/* artigos: criar = qualquer pessoa; editar = dono/admin; apagar = admin */
export async function createItem(input: ItemFormInput) {
  return inventoryAction("inventory:write", async ({ actor }) => ({ itemId: (await createItemOp(actor, itemSchema.parse(input))).id }));
}
export async function updateItem(input: ItemFormInput & { itemId: number }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const { itemId, ...rest } = itemSchema.extend({ itemId: id }).parse(input);
    return { version: (await updateItemOp(actor, itemId, rest)).version };
  });
}
export async function setItemPhoto(input: { itemId: number; photoUrl: string }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z.object({ itemId: id, photoUrl: z.string().max(1000) }).parse(input);
    await setItemPhotoOp(actor, v.itemId, v.photoUrl);
  });
}
export async function deleteItem(input: { itemId: number }) {
  return inventoryAction("inventory:admin", async ({ actor }) => {
    await deleteItemOp(actor, z.object({ itemId: id }).parse(input).itemId);
  });
}

/* sítios: criar = inventory:write; editar/apagar = inventory:admin */
const locationSchema = z.object({ parentId: id.nullable().optional(), name: z.string().trim().min(1, "O nome é obrigatório.").max(200), description: text.optional(), version: id.optional() });
export async function createLocation(input: z.input<typeof locationSchema>) {
  return inventoryAction("inventory:write", async ({ actor }) => ({ locationId: (await createLocationOp(actor, locationSchema.parse(input))).id }));
}
export async function updateLocation(input: z.input<typeof locationSchema> & { locationId: number }) {
  return inventoryAction("inventory:admin", async ({ actor }) => {
    const { locationId, ...rest } = locationSchema.extend({ locationId: id }).parse(input);
    return { version: (await updateLocationOp(actor, locationId, rest)).version };
  });
}
export async function deleteLocation(input: { locationId: number }) {
  return inventoryAction("inventory:admin", async ({ actor }) => {
    await deleteLocationOp(actor, z.object({ locationId: id }).parse(input).locationId);
  });
}

/* categorias */
const categorySchema = z.object({ parentId: id.nullable().optional(), name: z.string().trim().min(1, "O nome é obrigatório.").max(200), version: id.optional() });
export async function createCategory(input: z.input<typeof categorySchema>) {
  return inventoryAction("inventory:write", async ({ actor }) => ({ categoryId: (await createCategoryOp(actor, categorySchema.parse(input))).id }));
}
export async function updateCategory(input: z.input<typeof categorySchema> & { categoryId: number }) {
  return inventoryAction("inventory:admin", async ({ actor }) => {
    const { categoryId, ...rest } = categorySchema.extend({ categoryId: id }).parse(input);
    return { version: (await updateCategoryOp(actor, categoryId, rest)).version };
  });
}
export async function deleteCategory(input: { categoryId: number }) {
  return inventoryAction("inventory:admin", async ({ actor }) => {
    await deleteCategoryOp(actor, z.object({ categoryId: id }).parse(input).categoryId);
  });
}
