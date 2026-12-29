"use server";

import { z } from "zod";
import { createMap as createMapOp, deleteMap as deleteMapOp, ensureDefaultMap as ensureDefaultMapOp, updateMap as updateMapOp } from "@/lib/inventory/ops-maps";
import { getMap } from "@/lib/inventory/queries";
import { inventoryAction } from "../_lib/guard";
import { id } from "../_lib/schemas";

/** Plantas das salas: só inventory:admin (a leitura é por `lib/inventory/queries.ts`). */
const shape = z.object({
  id: z.string().min(1).max(40),
  label: z.string().max(80),
  kind: z.enum(["storage", "furniture", "fixture"]),
  color: z.string(),
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
  link: z.string().default(""),
});
const mapSchema = z.object({
  name: z.string().trim().min(1, "O nome é obrigatório."),
  locationId: id.nullable().default(null),
  width: z.number(),
  height: z.number(),
  shapes: z.array(shape).max(500),
  version: id.optional(),
});

export async function createMap(input: z.input<typeof mapSchema>) {
  return inventoryAction("inventory:admin", async ({ actor, log }) => {
    const m = await createMapOp(actor, mapSchema.parse(input));
    log({ action: "map.create", entity: "map", entityId: m.id, label: m.name });
    return { mapId: m.id };
  });
}
export async function updateMap(input: z.input<typeof mapSchema> & { mapId: number }) {
  return inventoryAction("inventory:admin", async ({ actor, log }) => {
    const { mapId, ...rest } = mapSchema.extend({ mapId: id }).parse(input);
    const m = await updateMapOp(actor, mapId, rest);
    log({ action: "map.update", entity: "map", entityId: mapId, label: m.name });
    return { version: m.version };
  });
}
export async function deleteMap(input: { mapId: number }) {
  return inventoryAction("inventory:admin", async ({ actor, log }) => {
    const { mapId } = z.object({ mapId: id }).parse(input);
    const label = (await getMap(mapId))?.name ?? "";
    await deleteMapOp(actor, mapId);
    log({ action: "map.delete", label });
  });
}
/** Cria a planta «Sala PST» de origem, se ainda não existir. */
export async function ensureDefaultMap() {
  return inventoryAction("inventory:admin", async ({ log }) => {
    const r = await ensureDefaultMapOp();
    if (r.created) log({ action: "map.create", entity: "map", entityId: r.id, label: "Sala PST" });
    return r;
  });
}
