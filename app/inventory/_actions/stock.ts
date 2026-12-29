"use server";

import { z } from "zod";
import { adjustStock, deleteStock, moveStock, receiveStock, returnStock, takeStock, updateStockDetails, writeOffStock } from "@/lib/inventory/ops-stock";
import { changes } from "@/lib/inventory/history-labels";
import { describe, forWhom, joinDetails, ownerName, placeName } from "@/lib/inventory/history";
import { fmtQty } from "@/lib/inventory/quantity";
import { COUNT_STATE_LABELS } from "../_components/labels";
import { inventoryAction } from "../_lib/guard";
import { countState, day, id, owner, purpose, qty, text } from "../_lib/schemas";

/** Com inventory:write tira-se, devolve-se e move-se; receber precisa de inventory:edit, contar/editar também de ser dono (ou admin), e abater/apagar de inventory:remove. */

const amount = (n: number, unit: string) => `${fmtQty(n)} ${unit}`.trim();

export async function receive(input: z.input<typeof receiveSchema>) {
  return inventoryAction("inventory:edit", async ({ actor, log }) => {
    const v = receiveSchema.parse(input);
    const s = await receiveStock(actor, v);
    const d = await describe.stock(s.id);
    log({ action: "stock.receive", entity: "stock", entityId: s.id, label: d.label, details: joinDetails(v.countState === "uncounted" ? "por contar" : amount(v.quantity, d.unit), d.place, v.note?.trim()) });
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
  return inventoryAction("inventory:write", async ({ actor, log }) => {
    const { stockId, quantity, ...why } = z.object({ stockId: id, quantity: qty }).extend(purpose.shape).parse(input);
    const d = await describe.stock(stockId);
    const s = await takeStock(actor, stockId, quantity, why);
    log({ action: "stock.take", entity: "stock", entityId: stockId, label: d.label, details: joinDetails(amount(quantity, d.unit), d.place, await forWhom(why), why.note?.trim()) });
    return { quantity: s.quantity };
  });
}

export async function giveBack(input: { stockId: number; quantity: number } & z.input<typeof purpose>) {
  return inventoryAction("inventory:write", async ({ actor, log }) => {
    const { stockId, quantity, ...why } = z.object({ stockId: id, quantity: qty }).extend(purpose.shape).parse(input);
    const d = await describe.stock(stockId);
    const s = await returnStock(actor, stockId, quantity, why);
    log({ action: "stock.return", entity: "stock", entityId: stockId, label: d.label, details: joinDetails(amount(quantity, d.unit), d.place, why.note?.trim()) });
    return { quantity: s.quantity };
  });
}

export async function move(input: { stockId: number; toLocationId: number; quantity: number; note?: string }) {
  return inventoryAction("inventory:write", async ({ actor, log }) => {
    const v = z.object({ stockId: id, toLocationId: id, quantity: qty, note: text.optional() }).parse(input);
    const d = await describe.stock(v.stockId);
    const s = await moveStock(actor, v.stockId, v.toLocationId, v.quantity, v.note);
    log({ action: "stock.move", entity: "stock", entityId: s.id, label: d.label, details: joinDetails(d.row.countState === "uncounted" ? "lote inteiro" : amount(v.quantity, d.unit), `${d.place} → ${await placeName(v.toLocationId)}`, v.note?.trim()) });
    return { stockId: s.id };
  });
}

export async function adjust(input: { stockId: number; counted: number; countState?: "exact" | "approx" | "uncounted"; note?: string }) {
  return inventoryAction("inventory:edit", async ({ actor, log }) => {
    const v = z.object({ stockId: id, counted: qty, countState: countState.optional(), note: text.optional() }).parse(input);
    const d = await describe.stock(v.stockId);
    const s = await adjustStock(actor, v.stockId, v.counted, v.countState, v.note);
    log({
      action: "stock.adjust", entity: "stock", entityId: v.stockId, label: d.label,
      details: joinDetails(changes({ Quantidade: [fmtQty(d.row.quantity), fmtQty(s.quantity)], Contagem: [COUNT_STATE_LABELS[d.row.countState], COUNT_STATE_LABELS[s.countState]] }) || "sem diferenças", v.note?.trim()),
    });
    return { quantity: s.quantity };
  });
}

export async function writeOff(input: { stockId: number; quantity: number; note?: string; overrideReserved?: boolean }) {
  return inventoryAction("inventory:remove", async ({ actor, log }) => {
    const v = z.object({ stockId: id, quantity: qty, note: text.optional(), overrideReserved: z.boolean().optional() }).parse(input);
    const d = await describe.stock(v.stockId);
    const s = await writeOffStock(actor, v.stockId, v.quantity, v.note ?? "", v.overrideReserved);
    log({ action: "stock.write_off", entity: "stock", entityId: v.stockId, label: d.label, details: joinDetails(amount(v.quantity, d.unit), d.place, v.note?.trim()) });
    return { quantity: s.quantity };
  });
}

export async function updateStock(input: { stockId: number; lot?: string; expiresOn?: string | null; owner?: z.input<typeof owner>; version?: number }) {
  return inventoryAction("inventory:edit", async ({ actor, log }) => {
    const v = z.object({ stockId: id, lot: text.optional(), expiresOn: day.nullable().optional(), owner: owner.optional(), version: id.optional() }).parse(input);
    const { label, row: b } = await describe.stock(v.stockId);
    const s = await updateStockDetails(actor, v.stockId, v);
    log({ action: "stock.update", entity: "stock", entityId: v.stockId, label, details: changes({ Lote: [b.lot, s.lot], Validade: [b.expiresOn, s.expiresOn], Dono: [await ownerName(b), await ownerName(s)] }) });
    return { version: s.version };
  });
}

export async function removeStock(input: { stockId: number }) {
  return inventoryAction("inventory:remove", async ({ actor, log }) => {
    const { stockId } = z.object({ stockId: id }).parse(input);
    const d = await describe.stock(stockId);
    await deleteStock(actor, stockId);
    log({ action: "stock.delete", label: d.label, details: joinDetails(d.row.countState === "uncounted" ? "por contar" : amount(d.row.quantity, d.unit), d.place) });
  });
}
