import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";

/**
 * Cada mutação de stock/unidades/reservas é UMA instrução SQL (CTEs que alteram
 * dados) com guardas na cláusula WHERE — o driver HTTP do Neon não tem transações
 * interativas, mas uma instrução é atómica: ou a quantidade muda e o movimento de
 * auditoria é escrito, ou nada acontece (e assim nunca fica negativa com pedidos
 * concorrentes). Para várias instruções que têm de entrar juntas usa-se `db.batch`.
 */

/** Corre uma instrução e devolve as linhas (objetos com nomes de coluna). */
export async function rows<T extends Record<string, unknown>>(query: SQL): Promise<T[]> {
  const res = (await db.execute(query)) as unknown as { rows?: T[] } | T[];
  return Array.isArray(res) ? res : (res.rows ?? []);
}

/** Parâmetros tipados (o Postgres precisa de saber o tipo em `NULL`). */
export const p = {
  int: (v: number | null | undefined) => sql`${v ?? null}::integer`,
  num: (v: number | null | undefined) => sql`${v ?? null}::numeric`,
  uuid: (v: string | null | undefined) => sql`${v ?? null}::uuid`,
  text: (v: string | null | undefined) => sql`${v ?? null}::text`,
  date: (v: string | null | undefined) => sql`${v ?? null}::date`,
  ts: (v: Date | null | undefined) => sql`${v ? v.toISOString() : null}::timestamptz`,
  bool: (v: boolean) => sql`${v}::boolean`,
};

/** Estado de contagem resultante de juntar dois lotes (expressões SQL). */
export function combinedState(a: SQL, b: SQL): SQL {
  return sql`(CASE WHEN ${a} = 'uncounted' OR ${b} = 'uncounted' THEN 'uncounted'
                   WHEN ${a} = 'approx' OR ${b} = 'approx' THEN 'approx'
                   ELSE 'exact' END)::inv_count_state`;
}

/** Soma das reservas a decorrer hoje num lote (expressão SQL correlacionada). */
export function reservedOnStock(stockIdCol: SQL, today: string): SQL {
  return sql`COALESCE((SELECT sum(r.quantity) FROM inv_reservation r
      WHERE r.stock_id = ${stockIdCol} AND r.released_at IS NULL
        AND (r.starts_on IS NULL OR r.starts_on <= ${today}::date)
        AND (r.until IS NULL OR r.until >= ${today}::date)), 0)`;
}
