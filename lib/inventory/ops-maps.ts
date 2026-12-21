import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { InvRoomMap } from "@/db/schema";
import { parseMapLink } from "./codes";
import { ChangedError, ForbiddenOwnerError, InventoryError, NotFoundError } from "./errors";
import { validateMap, type MapBody } from "./maps";
import type { Actor } from "./ownership";
import { SALA_PST_MAP } from "./sala-pst-map";

/** Plantas das salas. Só inventory:admin cria/edita/apaga; toda a gente lê (queries.ts). */

function requireAdmin(actor: Actor) {
  if (!actor.isAdmin) throw new ForbiddenOwnerError("Só os admins do inventário podem editar plantas.");
}

/** Só os links NOVOS têm de existir (um link guardado pode apontar para algo apagado entretanto). */
async function checkNewLinks(body: MapBody, known: Set<string>) {
  const wanted = new Map<string, Set<number>>();
  for (const s of body.shapes) {
    if (!s.link || known.has(s.link)) continue;
    const l = parseMapLink(s.link)!;
    wanted.set(l.kind, (wanted.get(l.kind) ?? new Set()).add(l.id));
  }
  const tables = {
    L: schema.invLocation, I: schema.invItem, S: schema.invStock, A: schema.invAsset, C: schema.invCategory,
  } as const;
  for (const [kind, ids] of wanted) {
    const t = tables[kind as keyof typeof tables];
    const found = await db.select({ id: t.id }).from(t).where(inArray(t.id, [...ids]));
    if (found.length !== ids.size) throw new InventoryError("O que uma forma representa não existe.");
  }
  if (body.locationId != null) {
    const [l] = await db.select({ id: schema.invLocation.id }).from(schema.invLocation).where(eq(schema.invLocation.id, body.locationId));
    if (!l) throw new InventoryError("Sítio desconhecido.");
  }
}

export async function createMap(actor: Actor, input: MapBody): Promise<InvRoomMap> {
  requireAdmin(actor);
  const body = validateMap(input);
  await checkNewLinks(body, new Set());
  const [row] = await db.insert(schema.invRoomMap).values(body).returning();
  return row;
}

export async function updateMap(actor: Actor, id: number, input: MapBody & { version?: number }): Promise<InvRoomMap> {
  requireAdmin(actor);
  const [cur] = await db.select().from(schema.invRoomMap).where(eq(schema.invRoomMap.id, id)).limit(1);
  if (!cur) throw new NotFoundError("Planta não encontrada.");
  const body = validateMap(input);
  await checkNewLinks(body, new Set(cur.shapes.map((s) => s.link).filter(Boolean)));
  const where = [eq(schema.invRoomMap.id, id)];
  if (input.version != null) where.push(eq(schema.invRoomMap.version, input.version));
  const [row] = await db
    .update(schema.invRoomMap)
    .set({ ...body, version: sql`${schema.invRoomMap.version} + 1` })
    .where(and(...where))
    .returning();
  if (!row) throw new ChangedError();
  return row;
}

export async function deleteMap(actor: Actor, id: number): Promise<void> {
  requireAdmin(actor);
  await db.delete(schema.invRoomMap).where(eq(schema.invRoomMap.id, id));
}

/** Cria a planta «Sala PST» de origem se ainda não existir nenhuma com esse nome (idempotente). */
export async function ensureDefaultMap(): Promise<{ created: boolean; id: number }> {
  const [cur] = await db.select().from(schema.invRoomMap).where(eq(schema.invRoomMap.name, SALA_PST_MAP.name)).limit(1);
  if (cur) return { created: false, id: cur.id };
  const [loc] = await db
    .select({ id: schema.invLocation.id })
    .from(schema.invLocation)
    .where(and(sql`${schema.invLocation.parentId} IS NULL`, sql`lower(${schema.invLocation.name}) = lower(${SALA_PST_MAP.name})`))
    .limit(1);
  const [row] = await db.insert(schema.invRoomMap).values({ ...SALA_PST_MAP, locationId: loc?.id ?? null }).returning();
  return { created: true, id: row.id };
}
