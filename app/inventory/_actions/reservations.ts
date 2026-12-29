"use server";

import { z } from "zod";
import { releaseReservation, reserve as reserveOp } from "@/lib/inventory/ops-reservations";
import { inventoryAction } from "../_lib/guard";
import { day, id, qty, text, uuid } from "../_lib/schemas";

/** Reserva parte de um lote (`stockId` + `quantity`) ou uma unidade (`assetId`). */
export async function reserve(input: {
  stockId?: number | null;
  assetId?: number | null;
  quantity?: number;
  projectId?: number | null;
  departmentId?: string | null;
  note: string;
  startsOn?: string | null;
  until?: string | null;
}) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z
      .object({
        stockId: id.nullable().optional(), assetId: id.nullable().optional(), quantity: qty.optional(), projectId: id.nullable().optional(),
        departmentId: uuid.nullable().optional(), note: text, startsOn: day.nullable().optional(), until: day.nullable().optional(),
      })
      .parse(input);
    return reserveOp(actor, v);
  });
}

/** Quem a fez, o dono dela ou um admin. */
export async function release(input: { reservationId: number }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    await releaseReservation(actor, z.object({ reservationId: id }).parse(input).reservationId);
  });
}
