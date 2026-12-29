import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Permission } from "@/lib/authz";
import { ForbiddenError } from "@/lib/session";
import { getInventoryAccess, whoOf } from "@/lib/inventory/access";
import { loadActor } from "@/lib/inventory/context";
import { InventoryError } from "@/lib/inventory/errors";
import { inventoryCan, inventoryDenied, type InventoryWho } from "@/lib/inventory/gate";
import { recordHistory, type HistoryEntry } from "@/lib/inventory/history";
import type { Actor } from "@/lib/inventory/ownership";

export type ActionResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string; conflict?: boolean };

export type InventoryContext = { who: InventoryWho; actor: Actor; userId: string; name: string; email: string };

/**
 * Quem está a usar o inventário e o que pode fazer (`who: "viewer"` = leu o QR, sem conta e só para ver).
 * Lança ForbiddenError sem acesso ou sem a permissão. Usado por TODAS as actions de
 * app/inventory/_actions e pelas páginas da área /inventory.
 */
export async function requireInventory(permission: Permission = "inventory:read"): Promise<InventoryContext> {
  const access = await getInventoryAccess();
  if (!access) throw new ForbiddenError("Sessão inválida");
  const who = whoOf(access);
  const denied = inventoryDenied(who, permission);
  if (denied) throw new ForbiddenError(denied);
  if (access.kind === "viewer") return { who, actor: { userId: "", isAdmin: false, departmentIds: [], projectIds: [] }, userId: "", name: "", email: "" };
  const actor = await loadActor(access.user.id, inventoryCan(who, "inventory:admin"));
  return { who, actor, userId: access.user.id, name: access.user.name, email: access.user.email };
}

function message(e: unknown): { error: string; conflict?: boolean } {
  if (e instanceof InventoryError || e instanceof ForbiddenError) {
    return { error: e.message, conflict: e.name === "ConflictError" || undefined };
  }
  if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? "Dados inválidos" };
  const msg = e instanceof Error ? `${e.message} ${(e.cause as Error | undefined)?.message ?? ""}` : String(e);
  if (/foreign key|violates/i.test(msg)) return { error: "Isto está em uso e não pode ser removido." };
  console.error("[inventory action]", e);
  return { error: "Ocorreu um erro inesperado. Tenta novamente." };
}

/**
 * Corre uma action do inventário: verifica a permissão, valida/executa, apanha
 * erros e devolve `{ ok }`. Um `conflict: true` significa "isto está reservado
 * para outros": a UI pergunta e repete com `overrideReserved: true`.
 * O que altera alguma coisa chama `log(...)`: fica no histórico quando a action corre bem.
 */
export async function inventoryAction<T extends object = object>(
  permission: Permission,
  fn: (ctx: InventoryContext & { log: (entry: HistoryEntry) => void }) => Promise<T | void>,
  opts: { mutates?: boolean } = {},
): Promise<ActionResult<T>> {
  try {
    const ctx = await requireInventory(permission);
    const entries: HistoryEntry[] = [];
    const r = await fn({ ...ctx, log: (e) => void entries.push(e) });
    if (ctx.who !== "viewer") await recordHistory({ id: ctx.userId, name: ctx.name, email: ctx.email, role: ctx.who }, entries);
    if (opts.mutates !== false) revalidatePath("/inventory", "layout");
    return { ok: true, ...((r ?? {}) as T) };
  } catch (e) {
    return { ok: false, ...message(e) };
  }
}

