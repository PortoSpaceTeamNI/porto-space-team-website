import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { parseCode, type CodeKind } from "@/lib/inventory/codes";

export type InitialLabel = { kind: CodeKind; id: number; caption: string };

/** Lê `?codes=I5,L12` e acrescenta o texto curto de cada um (nome do artigo/sítio). Ignora códigos inválidos ou inexistentes. */
export async function initialLabels(param: string | undefined): Promise<InitialLabel[]> {
  const parsed = (param ?? "")
    .split(/[,\s]+/)
    .map((c) => parseCode(c))
    .filter((c): c is NonNullable<ReturnType<typeof parseCode>> => !!c)
    .slice(0, 100);
  if (parsed.length === 0) return [];
  const ids = (k: CodeKind) => parsed.filter((p) => p.kind === k).map((p) => p.id);
  const [locs, items, stocks, assets] = await Promise.all([
    ids("L").length ? db.select({ id: schema.invLocation.id, name: schema.invLocation.name }).from(schema.invLocation).where(inArray(schema.invLocation.id, ids("L"))) : [],
    ids("I").length ? db.select({ id: schema.invItem.id, name: schema.invItem.name, label: schema.invItem.labelText }).from(schema.invItem).where(inArray(schema.invItem.id, ids("I"))) : [],
    ids("S").length
      ? db.select({ id: schema.invStock.id, name: schema.invItem.name, label: schema.invItem.labelText }).from(schema.invStock).innerJoin(schema.invItem, eq(schema.invStock.itemId, schema.invItem.id)).where(inArray(schema.invStock.id, ids("S")))
      : [],
    ids("A").length
      ? db.select({ id: schema.invAsset.id, name: schema.invItem.name, label: schema.invItem.labelText }).from(schema.invAsset).innerJoin(schema.invItem, eq(schema.invAsset.itemId, schema.invItem.id)).where(inArray(schema.invAsset.id, ids("A")))
      : [],
  ]);
  const cap = {
    L: new Map(locs.map((x) => [x.id, x.name])),
    I: new Map(items.map((x) => [x.id, x.label || x.name])),
    S: new Map(stocks.map((x) => [x.id, x.label || x.name])),
    A: new Map(assets.map((x) => [x.id, x.label || x.name])),
  };
  return parsed.filter((p) => cap[p.kind].has(p.id)).map((p) => ({ kind: p.kind, id: p.id, caption: cap[p.kind].get(p.id) ?? "" }));
}
