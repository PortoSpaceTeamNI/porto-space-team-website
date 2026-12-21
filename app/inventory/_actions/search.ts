"use server";

import { listItems, resolveCode, searchAll } from "@/lib/inventory/queries";
import { inventoryAction } from "../_lib/guard";

/** Pesquisa global (artigos pt/en sem acentos, sítios, códigos) para o campo de pesquisa. */
export async function searchInventory(input: { q: string }) {
  return inventoryAction("inventory:read", async () => ({ result: await searchAll(String(input.q ?? "").slice(0, 200)) }), { mutates: false });
}

/** Resolve um código lido de uma etiqueta ("A107" ou o URL do QR) para o caminho da página. */
export async function scanCode(input: { code: string }) {
  return inventoryAction("inventory:read", async () => ({ target: await resolveCode(String(input.code ?? "").slice(0, 300)) }), { mutates: false });
}

export async function findItems(input: { q?: string; limit?: number }) {
  return inventoryAction("inventory:read", async () => ({ items: await listItems({ q: input.q?.slice(0, 200), limit: Math.min(input.limit ?? 30, 100) }) }), { mutates: false });
}
