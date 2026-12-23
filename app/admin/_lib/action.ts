import "server-only";
import { z } from "zod";
import { asc, eq, max, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import type { Permission } from "@/lib/authz";
import { ForbiddenError, requirePermission } from "@/lib/session";

export type ActionResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

export const loc = z.object({
  en: z.string().trim().min(1, "Preenche a versão em inglês"),
  pt: z.string().trim().min(1, "Preenche a versão em português"),
});
/** Opcional, mas se uma língua estiver preenchida a outra também tem de estar (o inglês nunca fica em branco). */
export const locOpt = z
  .object({ en: z.string().trim(), pt: z.string().trim() })
  .superRefine((v, ctx) => {
    if (v.pt && !v.en) ctx.addIssue({ code: "custom", path: ["en"], message: "Preenche a versão em inglês" });
    else if (v.en && !v.pt) ctx.addIssue({ code: "custom", path: ["pt"], message: "Preenche a versão em português" });
  });
export const optUrl = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

function errorMessage(e: unknown): string {
  if (e instanceof ForbiddenError) return e.message;
  if (e instanceof z.ZodError) return e.issues[0]?.message ?? "Dados inválidos";
  const msg = e instanceof Error ? `${e.message} ${(e.cause as Error | undefined)?.message ?? ""}` : String(e);
  if (/duplicate key|unique/i.test(msg)) return "Já existe um registo com estes dados (ex.: slug repetido).";
  if (/foreign key|violates/i.test(msg)) return "Este registo está em uso e não pode ser removido.";
  console.error("[admin action]", e);
  return "Ocorreu um erro inesperado. Tenta novamente.";
}

/** Corre uma ação do admin: verifica permissão, apanha erros e devolve `{ok}`. */
export async function guarded<T extends object = object>(
  permission: Permission,
  fn: () => Promise<T | void>,
): Promise<ActionResult<T>> {
  try {
    await requirePermission(permission);
    const r = await fn();
    return { ok: true, ...((r ?? {}) as T) };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

type PosTable = PgTable & { id: PgColumn; position: PgColumn };

export async function nextPosition(table: PosTable, where?: SQL): Promise<number> {
  const q = db.select({ m: max(table.position) }).from(table);
  const [row] = await (where ? q.where(where) : q);
  return (Number(row?.m) || 0) + 1;
}

/** Troca a posição de um registo com o vizinho (normaliza posições repetidas). */
export async function movePosition(table: PosTable, id: string, dir: "up" | "down", where?: SQL) {
  const q = db.select({ id: table.id, position: table.position }).from(table);
  const rows = (await (where ? q.where(where) : q).orderBy(asc(table.position), asc(table.id))) as {
    id: string;
    position: number;
  }[];
  const i = rows.findIndex((r) => r.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= rows.length) return;
  const order = rows.map((r) => r.id);
  [order[i], order[j]] = [order[j], order[i]];
  await Promise.all(
    order.map((rid, idx) =>
      rows.find((r) => r.id === rid)!.position === idx && rows[idx].id === rid
        ? null
        : db.update(table).set({ position: idx } as never).where(eq(table.id, rid)),
    ),
  );
}

export const idSchema = z.string().uuid();
export const dirSchema = z.enum(["up", "down"]);
