import "server-only";
import { and, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { NotFoundError } from "./errors";
import { todayLisbon } from "./rules";

/** Leituras simples por id que lançam NotFoundError (usadas pelas operações). */
const one = async <T>(p: Promise<T[]>, what: string): Promise<T> => {
  const [row] = await p;
  if (!row) throw new NotFoundError(`${what} não encontrado.`);
  return row;
};

export const getStockRow = (id: number) =>
  one(db.select().from(schema.invStock).where(eq(schema.invStock.id, id)).limit(1), "Lote");
export const getItemRow = (id: number) =>
  one(db.select().from(schema.invItem).where(eq(schema.invItem.id, id)).limit(1), "Artigo");
export const getAssetRow = (id: number) =>
  one(db.select().from(schema.invAsset).where(eq(schema.invAsset.id, id)).limit(1), "Unidade");
export const getLocationRow = (id: number) =>
  one(db.select().from(schema.invLocation).where(eq(schema.invLocation.id, id)).limit(1), "Sítio");
export const getCategoryRow = (id: number) =>
  one(db.select().from(schema.invCategory).where(eq(schema.invCategory.id, id)).limit(1), "Categoria");
export const getReservationRow = (id: number) =>
  one(db.select().from(schema.invReservation).where(eq(schema.invReservation.id, id)).limit(1), "Reserva");

/** Reservas por cumprir: a decorrer ou marcadas para mais tarde (não libertadas, não expiradas). */
export const liveReservation = () => {
  const today = todayLisbon();
  return and(isNull(schema.invReservation.releasedAt), or(isNull(schema.invReservation.until), gte(schema.invReservation.until, today)));
};
/** Só as que estão a decorrer hoje. */
export const activeReservation = () => and(liveReservation(), or(isNull(schema.invReservation.startsOn), lte(schema.invReservation.startsOn, todayLisbon())));
/** As que já começaram primeiro, depois por data de início. */
export const byStart = sql`${schema.invReservation.startsOn} ASC NULLS FIRST, ${schema.invReservation.id}`;

export async function liveReservationsOfAsset(assetId: number) {
  return db.select().from(schema.invReservation).where(and(eq(schema.invReservation.assetId, assetId), liveReservation())).orderBy(byStart);
}

export async function liveReservationsOfStock(stockId: number) {
  return db
    .select({ r: schema.invReservation, userName: schema.user.name })
    .from(schema.invReservation)
    .leftJoin(schema.user, eq(schema.user.id, schema.invReservation.userId))
    .where(and(eq(schema.invReservation.stockId, stockId), liveReservation()))
    .orderBy(byStart);
}
