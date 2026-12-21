"use server";

import { z } from "zod";
import { getItemDetail, getLocationSubtreeContents } from "@/lib/inventory/queries";
import { inventoryAction } from "../_lib/guard";
import { id } from "../_lib/schemas";

/** Linhas simples (sem Dates) para a planta, o seletor de etiquetas e os empréstimos. */
export type SlimStock = {
  id: number;
  itemId: number;
  itemName: string;
  unit: string;
  quantity: number;
  countState: "exact" | "approx" | "uncounted";
  free: number;
  lot: string;
  locationId: number;
  locationPath: string;
};
export type SlimAsset = {
  id: number;
  itemId: number;
  itemName: string;
  serial: string;
  status: "available" | "broken" | "in_repair" | "retired" | "on_loan";
  locationId: number | null;
  locationPath: string | null;
  loanUserName: string | null;
};

/** O que está num sítio e nos sítios dentro dele (planta: tocar numa forma). */
export async function locationContents(input: { locationId: number }) {
  return inventoryAction(
    "inventory:read",
    async () => {
      const { locationId } = z.object({ locationId: id }).parse(input);
      const c = await getLocationSubtreeContents(locationId);
      return {
        stock: c.stock.map<SlimStock>((s) => ({
          id: s.id, itemId: s.itemId, itemName: s.itemName, unit: s.itemUnit, quantity: s.quantity, countState: s.countState,
          free: s.free, lot: s.lot, locationId: s.locationId, locationPath: s.locationPath,
        })),
        assets: c.assets.map<SlimAsset>((a) => ({
          id: a.id, itemId: a.itemId, itemName: a.itemName, serial: a.serial, status: a.status, locationId: a.locationId,
          locationPath: a.locationPath, loanUserName: a.loan?.userName ?? null,
        })),
      };
    },
    { mutates: false },
  );
}

/** Onde está um artigo (lotes e unidades): planta, etiquetas e empréstimos. */
export async function itemUnits(input: { itemId: number }) {
  return inventoryAction(
    "inventory:read",
    async ({ actor }) => {
      const { itemId } = z.object({ itemId: id }).parse(input);
      const d = await getItemDetail(actor, itemId);
      if (!d) return { found: false as const, stock: [] as SlimStock[], assets: [] as SlimAsset[] };
      return {
        found: true as const,
        stock: d.stock.map<SlimStock>((s) => ({
          id: s.id, itemId: s.itemId, itemName: s.itemName, unit: s.itemUnit, quantity: s.quantity, countState: s.countState,
          free: s.free, lot: s.lot, locationId: s.locationId, locationPath: s.locationPath,
        })),
        assets: d.assets.map<SlimAsset>((a) => ({
          id: a.id, itemId: a.itemId, itemName: a.itemName, serial: a.serial, status: a.status, locationId: a.locationId,
          locationPath: a.locationPath, loanUserName: a.loan?.userName ?? null,
        })),
      };
    },
    { mutates: false },
  );
}
