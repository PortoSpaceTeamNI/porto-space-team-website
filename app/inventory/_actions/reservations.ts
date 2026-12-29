"use server";

import { z } from "zod";
import { releaseReservation, reserve as reserveOp } from "@/lib/inventory/ops-reservations";
import { describe, forWhom, joinDetails, type HistoryEntry } from "@/lib/inventory/history";
import { fmtQty } from "@/lib/inventory/quantity";
import { getReservationRow } from "@/lib/inventory/repo";
import { periodText } from "@/lib/inventory/rules";
import { inventoryAction } from "../_lib/guard";
import { day, id, qty, text, uuid } from "../_lib/schemas";

type Reserved = { stockId?: number | null; assetId?: number | null; quantity?: number; projectId?: number | null; departmentId?: string | null; startsOn?: string | null; until?: string | null; note: string };

/** Linha do histórico: o que está reservado, para quem e quando. */
async function reservationEntry(r: Reserved): Promise<Omit<HistoryEntry, "action">> {
  const target =
    r.stockId != null
      ? await describe.stock(r.stockId).then((d) => ({ entity: "stock" as const, entityId: r.stockId, label: d.label, qty: `${fmtQty(r.quantity ?? 0)} ${d.unit}`.trim() }))
      : { entity: "asset" as const, entityId: r.assetId, label: (await describe.asset(r.assetId!)).label, qty: "" };
  const { qty: q, ...rest } = target;
  return { ...rest, details: joinDetails(q, await forWhom(r), periodText({ startsOn: r.startsOn || null, until: r.until || null }), r.note.trim()) };
}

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
  return inventoryAction("inventory:write", async ({ actor, log }) => {
    const v = z
      .object({
        stockId: id.nullable().optional(), assetId: id.nullable().optional(), quantity: qty.optional(), projectId: id.nullable().optional(),
        departmentId: uuid.nullable().optional(), note: text, startsOn: day.nullable().optional(), until: day.nullable().optional(),
      })
      .parse(input);
    const r = await reserveOp(actor, v);
    log({ action: "reservation.create", ...(await reservationEntry(v)) });
    return r;
  });
}

/** Quem a fez, o dono dela ou um admin. */
export async function release(input: { reservationId: number }) {
  return inventoryAction("inventory:write", async ({ actor, log }) => {
    const { reservationId } = z.object({ reservationId: id }).parse(input);
    const r = await getReservationRow(reservationId);
    await releaseReservation(actor, reservationId);
    log({ action: "reservation.release", ...(await reservationEntry(r)) });
  });
}
