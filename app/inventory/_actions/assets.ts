"use server";

import { z } from "zod";
import { borrowAsset as borrow, createAssets as create, deleteAsset as del, giveBackAsset as giveBackOp, updateAsset as update } from "@/lib/inventory/ops-assets";
import { inventoryAction } from "../_lib/guard";
import { assetStatus, id, owner, text, uuid } from "../_lib/schemas";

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
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z
      .object({
        itemId: id, count: z.number().int().min(1).max(50).optional(), serial: text.optional(), locationId: id.nullable().optional(),
        condition: text.optional(), status: assetStatus.optional(), notes: text.optional(), owner: owner.optional(),
      })
      .parse(input);
    const assets = await create(actor, v);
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
  return inventoryAction("inventory:write", async ({ actor }) => {
    const { assetId, ...v } = z
      .object({
        assetId: id, serial: text.optional(), locationId: id.nullable().optional(), condition: text.optional(),
        status: assetStatus.optional(), notes: text.optional(), owner: owner.optional(), version: id.optional(),
      })
      .parse(input);
    const a = await update(actor, assetId, v);
    return { version: a.version };
  });
}

export async function deleteAsset(input: { assetId: number }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    await del(actor, z.object({ assetId: id }).parse(input).assetId);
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
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z
      .object({
        assetId: id, dueAt: z.string().datetime({ offset: true }).nullable().optional(), projectId: id.nullable().optional(),
        departmentId: uuid.nullable().optional(), note: text.optional(), overrideReserved: z.boolean().optional(),
      })
      .parse(input);
    return borrow(actor, { ...v, dueAt: v.dueAt ? new Date(v.dueAt) : null });
  });
}

export async function giveBackAsset(input: { assetId: number; locationId?: number | null; note?: string }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z.object({ assetId: id, locationId: id.nullable().optional(), note: text.optional() }).parse(input);
    await giveBackOp(actor, v.assetId, v.locationId, v.note);
  });
}
