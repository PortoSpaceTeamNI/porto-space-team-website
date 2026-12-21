import "server-only";
import { isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";

/** Números do início: itens, lotes, unidades e empréstimos em curso. */
export async function getDashboardCounts() {
  const [[items], [lots], [assets], [loans]] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(schema.invItem),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.invStock),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.invAsset),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.invLoan).where(isNull(schema.invLoan.returnedAt)),
  ]);
  return { items: items?.n ?? 0, lots: lots?.n ?? 0, assets: assets?.n ?? 0, openLoans: loans?.n ?? 0 };
}
