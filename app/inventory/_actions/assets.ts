"use server";

import { z } from "zod";
import { borrowAsset as borrow, createAssets as create, deleteAsset as del, giveBackAsset as giveBackOp, updateAsset as update } from "@/lib/inventory/ops-assets";
import { changes } from "@/lib/inventory/history-labels";
import { describe, forWhom, joinDetails, ownerName, placeName } from "@/lib/inventory/history";
import { InventoryError } from "@/lib/inventory/errors";
import { inventoryDenied, type InventoryWho } from "@/lib/inventory/gate";
import { ASSET_STATUS_LABELS } from "../_components/labels";
import { inventoryAction } from "../_lib/guard";
import { assetStatus, id, owner, text, uuid } from "../_lib/schemas";

/** Pôr uma unidade como «Abatida» é remover, mesmo que se faça ao criar ou editar. */
function assertMayRetire(who: InventoryWho) {
  const why = inventoryDenied(who, "inventory:remove");
  if (why) throw new InventoryError(why);
}

export async function createAssets(input: {
  itemId: number;
  count?: number;
  serial?: string;
  locationId?: number | null;
  condition?: string;
  status?: Exclude<z.infer<typeof assetStatus>, "on_loan">;
  notes?: string;
  owner?: z.input<typeof owner>;
}) {
  return inventoryAction("inventory:edit", async ({ who, actor, log }) => {
    const v = z
      .object({
        itemId: id, count: z.number().int().min(1).max(50).optional(), serial: text.optional(), locationId: id.nullable().optional(),
        condition: text.optional(), status: assetStatus.optional(), notes: text.optional(), owner: owner.optional(),
      })
      .parse(input);
    if (v.status === "retired") assertMayRetire(who);
    const assets = await create(actor, v);
    const [label, place] = await Promise.all([describe.item(v.itemId), placeName(v.locationId)]);
    const one = assets.length === 1 ? assets[0].id : null;
    log({
      action: "asset.create", entity: one ? "asset" : "item", entityId: one ?? v.itemId, label,
      details: joinDetails(`${assets.length} ${assets.length === 1 ? "unidade" : "unidades"}: ${assets.map((a) => `A${a.id}`).join(", ")}`, place),
    });
    return { assetIds: assets.map((a) => a.id) };
  });
}

export async function updateAsset(input: {
  assetId: number;
  serial?: string;
  locationId?: number | null;
  condition?: string;
  status?: z.infer<typeof assetStatus>;
  notes?: string;
  owner?: z.input<typeof owner>;
  version?: number;
}) {
  return inventoryAction("inventory:edit", async ({ who, actor, log }) => {
    const { assetId, ...v } = z
      .object({
        assetId: id, serial: text.optional(), locationId: id.nullable().optional(), condition: text.optional(),
        status: assetStatus.optional(), notes: text.optional(), owner: owner.optional(), version: id.optional(),
      })
      .parse(input);
    const { label, row: b } = await describe.asset(assetId);
    if (v.status === "retired" && b.status !== "retired") assertMayRetire(who);
    const a = await update(actor, assetId, v);
    const [from, to, ownerA, ownerB] = await Promise.all([placeName(b.locationId), placeName(a.locationId), ownerName(b), ownerName(a)]);
    log({
      action: "asset.update", entity: "asset", entityId: assetId, label,
      details: changes({ Estado: [ASSET_STATUS_LABELS[b.status], ASSET_STATUS_LABELS[a.status]], Sítio: [from, to], Série: [b.serial, a.serial], Condição: [b.condition, a.condition], Dono: [ownerA, ownerB], Notas: [b.notes, a.notes] }),
    });
    return { version: a.version };
  });
}

export async function deleteAsset(input: { assetId: number }) {
  return inventoryAction("inventory:remove", async ({ actor, log }) => {
    const { assetId } = z.object({ assetId: id }).parse(input);
    const { label } = await describe.asset(assetId);
    await del(actor, assetId);
    log({ action: "asset.delete", label });
  });
}

/** `dueAt` em ISO 8601. */
export async function borrowAsset(input: {
  assetId: number;
  dueAt?: string | null;
  projectId?: number | null;
  departmentId?: string | null;
  note?: string;
  overrideReserved?: boolean;
}) {
  return inventoryAction("inventory:write", async ({ actor, log }) => {
    const v = z
      .object({
        assetId: id, dueAt: z.string().datetime({ offset: true }).nullable().optional(), projectId: id.nullable().optional(),
        departmentId: uuid.nullable().optional(), note: text.optional(), overrideReserved: z.boolean().optional(),
      })
      .parse(input);
    const dueAt = v.dueAt ? new Date(v.dueAt) : null;
    const { label } = await describe.asset(v.assetId);
    const loan = await borrow(actor, { ...v, dueAt });
    log({
      action: "loan.borrow", entity: "asset", entityId: v.assetId, label,
      details: joinDetails(dueAt && `até ${dueAt.toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}`, await forWhom(v), v.note?.trim()),
    });
    return loan;
  });
}

export async function giveBackAsset(input: { assetId: number; locationId?: number | null; note?: string }) {
  return inventoryAction("inventory:write", async ({ actor, log }) => {
    const v = z.object({ assetId: id, locationId: id.nullable().optional(), note: text.optional() }).parse(input);
    const { label } = await describe.asset(v.assetId);
    await giveBackOp(actor, v.assetId, v.locationId, v.note);
    log({ action: "loan.return", entity: "asset", entityId: v.assetId, label, details: joinDetails(v.locationId != null && `para ${await placeName(v.locationId)}`, v.note?.trim()) });
  });
}
