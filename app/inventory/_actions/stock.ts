"use server";

import { z } from "zod";
import { adjustStock, deleteStock, moveStock, receiveStock, returnStock, takeStock, updateStockDetails, writeOffStock } from "@/lib/inventory/ops-stock";
import { inventoryAction } from "../_lib/guard";
import { countState, day, id, owner, purpose, qty, text } from "../_lib/schemas";

/** Qualquer pessoa com inventory:write recebe, tira, devolve e move; contar/abater/editar exige ser dono (ou admin). */

export async function receive(input: z.input<typeof receiveSchema>) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = receiveSchema.parse(input);
    const s = await receiveStock(actor, v);
    return { stockId: s.id, quantity: s.quantity };
  });
}
const receiveSchema = z.object({
  itemId: id,
  locationId: id,
  quantity: qty,
  lot: text.optional(),
  expiresOn: day.nullable().optional(),
  owner: owner.optional(),
  note: text.optional(),
  countState: countState.optional(),
});

export async function take(input: { stockId: number; quantity: number } & z.input<typeof purpose>) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const { stockId, quantity, ...why } = z.object({ stockId: id, quantity: qty }).extend(purpose.shape).parse(input);
    const s = await takeStock(actor, stockId, quantity, why);
    return { quantity: s.quantity };
  });
}

export async function giveBack(input: { stockId: number; quantity: number } & z.input<typeof purpose>) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const { stockId, quantity, ...why } = z.object({ stockId: id, quantity: qty }).extend(purpose.shape).parse(input);
    const s = await returnStock(actor, stockId, quantity, why);
    return { quantity: s.quantity };
  });
}

export async function move(input: { stockId: number; toLocationId: number; quantity: number; note?: string }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z.object({ stockId: id, toLocationId: id, quantity: qty, note: text.optional() }).parse(input);
    const s = await moveStock(actor, v.stockId, v.toLocationId, v.quantity, v.note);
    return { stockId: s.id };
  });
}

export async function adjust(input: { stockId: number; counted: number; countState?: "exact" | "approx" | "uncounted"; note?: string }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z.object({ stockId: id, counted: qty, countState: countState.optional(), note: text.optional() }).parse(input);
    const s = await adjustStock(actor, v.stockId, v.counted, v.countState, v.note);
    return { quantity: s.quantity };
  });
}

export async function writeOff(input: { stockId: number; quantity: number; note?: string; overrideReserved?: boolean }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z.object({ stockId: id, quantity: qty, note: text.optional(), overrideReserved: z.boolean().optional() }).parse(input);
    const s = await writeOffStock(actor, v.stockId, v.quantity, v.note ?? "", v.overrideReserved);
    return { quantity: s.quantity };
  });
}

export async function updateStock(input: { stockId: number; lot?: string; expiresOn?: string | null; owner?: z.input<typeof owner>; version?: number }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z.object({ stockId: id, lot: text.optional(), expiresOn: day.nullable().optional(), owner: owner.optional(), version: id.optional() }).parse(input);
    const s = await updateStockDetails(actor, v.stockId, v);
    return { version: s.version };
  });
}

export async function removeStock(input: { stockId: number }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    await deleteStock(actor, z.object({ stockId: id }).parse(input).stockId);
  });
}
