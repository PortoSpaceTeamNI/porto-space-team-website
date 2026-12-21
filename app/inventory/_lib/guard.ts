import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { can, type Permission } from "@/lib/authz";
import { ForbiddenError, getSession } from "@/lib/session";
import { loadActor } from "@/lib/inventory/context";
import { InventoryError } from "@/lib/inventory/errors";
import type { Actor } from "@/lib/inventory/ownership";

export type ActionResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string; conflict?: boolean };

/**
 * Quem está a usar o inventário e o que pode fazer. Lança ForbiddenError sem
 * sessão aprovada ou sem a permissão. Usado por TODAS as actions de
 * app/inventory/_actions e pelas páginas da área /inventory.
 */
export async function requireInventory(permission: Permission = "inventory:read"): Promise<{ actor: Actor; userId: string; name: string }> {
  const session = await getSession();
  if (!session) throw new ForbiddenError("Sessão inválida");
  if (!can(session.role, permission)) throw new ForbiddenError();
  const actor = await loadActor(session.user.id, can(session.role, "inventory:admin"));
  return { actor, userId: session.user.id, name: session.user.name };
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
 */
export async function inventoryAction<T extends object = object>(
  permission: Permission,
  fn: (ctx: { actor: Actor; userId: string; name: string }) => Promise<T | void>,
  opts: { mutates?: boolean } = {},
): Promise<ActionResult<T>> {
  try {
    const ctx = await requireInventory(permission);
    const r = await fn(ctx);
    if (opts.mutates !== false) revalidatePath("/inventory", "layout");
    return { ok: true, ...((r ?? {}) as T) };
  } catch (e) {
    return { ok: false, ...message(e) };
  }
}

